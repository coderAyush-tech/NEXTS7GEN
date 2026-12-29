import { render, screen, within, fireEvent, waitFor } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import PortalAccountForms from './PortalAccountForms';
import { createPortalAccount, portalDirectory } from '../../services/api';

vi.mock('../../services/api', () => ({
  createPortalAccount: vi.fn(),
  portalDirectory: vi.fn(async ({type}) => ({ [type + 's']: [] })),
}));

beforeEach(() => {
  createPortalAccount.mockReset();
  portalDirectory.mockClear();
});

function complete(type, email) {
  render(<PortalAccountForms sessionToken="test-admin" />);
  const form = within(screen.getByRole('region', { name: 'Create ' + type + ' login' }));
  const fill = (label, value) => fireEvent.change(form.getByLabelText(label), { target: { value } });
  fill(/full name/i, 'Demo Account');
  fill(/^Phone/, '9876543210');
  fill(type === 'student' ? /^Course/ : /^Subjects/, 'Java');
  if (email) fill(/^Email/, email);
  fireEvent.click(form.getByRole('button', { name: /ID and password/ }));
}

it.each(['student', 'teacher'])('confirms the registered %s email only on success', async type => {
  createPortalAccount.mockResolvedValue({credentialId:'demo',temporaryPassword:'demo-pass',emailSent:true});
  complete(type, 'test@example.com');
  expect(await screen.findByText(/Login details sent to test@example.com/)).toBeVisible();
  expect(createPortalAccount).toHaveBeenCalledWith(type, expect.objectContaining({ email:'test@example.com' }), {token:'test-admin'});
});

it('requires student email before creating an account', () => {
  complete('student', '');
  expect(screen.getByText('Enter the registered email.')).toBeVisible();
  expect(createPortalAccount).not.toHaveBeenCalled();
});

it('keeps credentials visible if sending failed without retrying account creation', async () => {
  createPortalAccount.mockResolvedValue({credentialId:'demo',temporaryPassword:'demo-pass',emailSent:false});
  complete('teacher', 'test@example.com');
  expect(await screen.findByRole('alert')).toHaveTextContent('Do not create another account');
  expect(screen.getByText('demo-pass')).toBeVisible();
  expect(createPortalAccount).toHaveBeenCalledOnce();
});

it('loads the newly created teacher into the teacher directory without a manual refresh', async () => {
  const row = { id: 'TCH-123', profile: { fullName: 'Demo Account', subjects: 'Java' } };
  let created = false;
  portalDirectory.mockImplementation(async ({ type }) => ({
    [type + 's']: type === 'teacher' && created ? [row] : [],
  }));
  createPortalAccount.mockImplementation(async () => {
    created = true;
    return {credentialId: row.id, temporaryPassword: 'demo-pass', emailSent: true};
  });
  render(<PortalAccountForms sessionToken="test-admin" />);
  await screen.findByText('No teachers found.');
  const form = within(screen.getByRole('region', { name: 'Create teacher login' }));
  for (const [label, value] of [[/full name/i,'Demo Account'],[/^Phone/,'9876543210'],[/^Subjects/,'Java'],[/^Email/,'test@example.com']]) {
    fireEvent.change(form.getByLabelText(label), { target: { value } });
  }
  fireEvent.click(form.getByRole('button', { name: /ID and password/ }));
  await waitFor(() => {
    const directory = within(screen.getByRole('region', { name: 'Teacher logins' }));
    expect(directory.getByRole('button', { name: /^Demo Account/ })).toBeVisible();
  });
  expect(screen.getByText('No students found.')).toBeVisible();
});
