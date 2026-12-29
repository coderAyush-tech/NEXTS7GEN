import { render, screen, fireEvent } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import PortalDirectory from './PortalDirectory';

// jsdom lacks the native modal methods.
HTMLDialogElement.prototype.showModal = function () { this.open = true; };
HTMLDialogElement.prototype.close = function () { this.open = false; };
afterEach(() => vi.unstubAllGlobals());

it.each(['student', 'teacher'])('edits and confirms removal of a %s without fetching credentials', async type => {
  const id = 'DEMO-12';
  const onChanged = vi.fn();
  let profile = { fullName: 'Demo Test', phone: '9876543210', email: 'demo@example.com',
    ...(type === 'student' ? { course: 'Java' } : { subjects: ['Java', 'Math'] }) };
  const changes = [];
  vi.stubGlobal('fetch', vi.fn(async (url, options) => {
    const path = String(url).split('?')[0];
    if (path.endsWith('/classroom/batches')) return Response.json(['Morning','Evening']);
    if (path.endsWith('/' + type + 's')) return Response.json({ [type + 's']: profile ? [{ id, profile }] : [] });
    if (path.endsWith('/' + id + '/profile')) return Response.json({ profile, hasTemporaryPassword: true });
    expect(path.endsWith('/' + type + 's/' + id)).toBe(true);
    changes.push(options.method);
    if (options.method === 'PUT') {
      profile = JSON.parse(options.body);
      return Response.json({ temporaryRevoked: true });
    }
    profile = null;
    return new Response(null, { status: 204 });
  }));
  render(<PortalDirectory token="admin" type={type} onChanged={onChanged} />);
  const click = async name => fireEvent.click(await screen.findByRole('button', { name }));
  await click('Edit Demo Test');
  fireEvent.change(await screen.findByDisplayValue('Demo Test'), { target: { value: 'Updated' } });
  fireEvent.change(screen.getByDisplayValue('demo@example.com'), { target: { value: 'new@example.com' } });
  expect(screen.getByText(/temporary password will expire/)).toBeTruthy();
  if (type === 'teacher') {
    await click('Choose existing student batches');
    fireEvent.click(await screen.findByLabelText('Morning'));
    fireEvent.click(screen.getByLabelText('Evening'));
  }
  await click('Save changes');
  await click('Delete Updated');
  expect(profile.email).toBe('new@example.com');
  if (type === 'teacher') expect(profile.batches).toBe('Morning\nEvening');
  if (type === 'teacher') expect(profile.subjects).toEqual(['Java', 'Math']);
  expect(screen.getByText(id)).toBeTruthy();
  await click('Cancel');
  expect(changes).toEqual(['PUT']);
  await click('Delete Updated');
  await click('Delete account');
  expect(await screen.findByText('No ' + type + 's found.')).toBeTruthy();
  expect(changes).toEqual(['PUT', 'DELETE']);
  expect(onChanged).toHaveBeenCalledWith(id);
});
