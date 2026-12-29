import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route, useNavigate } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';
import PortalPage from './PortalPage';
import PortalDirectory from '../components/admin/PortalDirectory';

function Navigation() {
  const go = useNavigate();
  return <><button onClick={() => go(-1)}>Back</button><button onClick={() => go(1)}>Forward</button></>;
}

function setup(type) {
  const mock = vi.fn(async (url) => Response.json(url.endsWith('/login') ? { token: 'portal' }
    : url.endsWith('/me') ? { fullName: 'Test User' } : { message: 'Check email' }));
  vi.stubGlobal('fetch', mock);
  render(<MemoryRouter initialEntries={['/', '/portal']}>
    <Navigation />
    <Routes><Route path="/" element={<p>Home</p>} /><Route path="/portal" element={<PortalPage type={type} />} /></Routes>
  </MemoryRouter>);
  return mock;
}

afterEach(() => vi.unstubAllGlobals());
const fill = (label, value) => fireEvent.change(screen.getByLabelText(label), {target: {value}});
const click = name => fireEvent.click(screen.getByRole('button', {name}));

async function login() {
  fill(/^(student|teacher) id/i, 'test-id');
  fill(/^password/i, 'example');
  click(/sign in to/i);
  await screen.findByRole('button', {name:'Account menu'});
}

it.each(['student','teacher'])('discards the %s session on Back, including Forward navigation', async type => {
  sessionStorage.setItem('next7gen.' + type + '.token', 'old');
  const mock = setup(type);
  await login();
  click('Back');
  expect(screen.getByText('Home')).toBeVisible();
  click('Forward');
  expect(screen.getByRole('button',{name:/sign in to/i})).toBeVisible();
  expect(sessionStorage.getItem('next7gen.' + type + '.token')).toBeNull();
  expect(mock).toHaveBeenCalledTimes(3);
});

it('changes the password and requires a fresh login', async () => {
  const mock = setup('student');
  await login();
  click('Account menu');
  click('Change password');
  fill('Current password','old');
  fill(/^New password/,'new-password');
  fill('Confirm new password','new-password');
  click('Update password');
  expect(await screen.findByText(/Password updated/)).toBeVisible();
  expect(mock.mock.lastCall[0]).toMatch(/student\/change-password$/);
  expect(mock.mock.lastCall[1].headers.Authorization).toBe('Bearer portal');
});

it('sends an email code and submits the new password for the same ID', async () => {
  const mock = setup('teacher');
  click('Forgot password?');
  fill(/ID for recovery/,'teacher-id');
  click('Send email code');
  await screen.findByLabelText('Email code');
  fill('Email code','12345678');
  fill(/^New password/,'new-password');
  fill('Confirm new password','new-password');
  click('Update password');
  await waitFor(() => expect(mock).toHaveBeenCalledTimes(2));
  expect(mock.mock.lastCall[0]).toMatch(/teacher\/reset-password$/);
  expect(JSON.parse(mock.mock.lastCall[1].body)).toEqual({credentialId:'teacher-id', code:'12345678',newPassword:'new-password'});
});

it('only loads the temporary password on selection and hides it when closed', async () => {
  const mock = vi.fn(async url => Response.json(url.endsWith('/STU-123') ? {temporaryPassword:'temp-value'}
    : {students:[{id:'STU-123',profile:{fullName:'Demo Name'}}]}));
  vi.stubGlobal('fetch',mock);
  render(<PortalDirectory type="student" token="admin" />);
  await screen.findByText('Demo Name');
  expect(mock).toHaveBeenCalledTimes(1);
  click('Demo Name');
  expect(await screen.findByText('temp-value')).toBeVisible();
  expect(screen.getByText('STU-123')).toBeVisible();
  click('Demo Name');
  expect(screen.queryByText('temp-value')).toBeNull();
});

it('fetches teacher credentials only on click and rechecks availability after closing', async () => {
  const mock = vi.fn()
    .mockResolvedValueOnce(Response.json({ teachers: [
      { id: 'TCH-321', profile: { fullName: 'Demo Teacher', subjects: ['Java', 'Math'] } },
    ] }))
    .mockResolvedValueOnce(Response.json({ credentialId: 'TCH-321', temporaryPassword: 'teacher-temp' }))
    .mockResolvedValueOnce(Response.json({ credentialId: 'TCH-321', temporaryPassword: '' }));
  vi.stubGlobal('fetch', mock);
  render(<PortalDirectory type="teacher" token="admin" />);
  await screen.findByText('Demo Teacher');
  expect(screen.getByText('Java, Math')).toBeVisible();
  expect(mock.mock.calls[0][0]).toMatch(/admin\/teachers\?/);
  expect(screen.queryByText('teacher-temp')).toBeNull();
  click(/^Demo Teacher/);
  expect(await screen.findByText('teacher-temp')).toBeVisible();
  expect(screen.getByText('TCH-321')).toBeVisible();
  expect(mock.mock.lastCall[0]).toMatch(/admin\/teachers\/TCH-321$/);
  expect(mock.mock.lastCall[1].headers.Authorization).toBe('Bearer admin');
  click(/^Demo Teacher/);
  expect(screen.queryByText('teacher-temp')).toBeNull();
  click(/^Demo Teacher/);
  expect(await screen.findByText(/teacher can use Forgot password/)).toBeVisible();
  expect(screen.queryByText('teacher-temp')).toBeNull();
});
