import { render, screen, within, fireEvent } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import PortalAccountForms from './PortalAccountForms';
import { createPortalAccount } from '../../services/api';

vi.mock('../../services/api', () => ({
  createPortalAccount: vi.fn(),
  studentDirectory: vi.fn(async () => ({ students: [] })),
}));

beforeEach(() => createPortalAccount.mockReset());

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
