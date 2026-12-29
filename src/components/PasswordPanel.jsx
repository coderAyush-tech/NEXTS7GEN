import { useState } from 'react';
import { portalPassword } from '../services/api';
import Button from './Button';

const field = 'mt-2 block min-h-12 w-full min-w-0 rounded-lg border border-[var(--border-strong)] bg-[var(--input)] px-3 text-base text-[var(--text-strong)]';
const link = 'min-h-11 text-sm font-bold text-cyan-700 underline underline-offset-4 dark:text-cyan-300';

export default function PasswordPanel({ type, token, initialId, startChange = false, onChanged, onToggle }) {
  const [mode, setMode] = useState(startChange ? 'change' : '');
  const [id, setId] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const label = type === 'student' ? 'Student ID' : 'Teacher ID';

  function open(next) {
    setId(initialId || '');
    setMode(next);
    onToggle?.(Boolean(next));
    setError('');
    setNotice('');
  }

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    const data = Object.fromEntries(new FormData(event.currentTarget));
    setError('');
    if (mode !== 'forgot' && data.newPassword !== data.confirm) {
      setError('The new passwords do not match.');
      return;
    }
    if (mode !== 'forgot' && new TextEncoder().encode(data.newPassword).length > 72) {
      setError('Use a shorter password (maximum 72 bytes).');
      return;
    }
    delete data.confirm;
    if (!token) data.credentialId = id.trim();
    setBusy(true);
    try {
      const result = await portalPassword(type, mode, data, token);
      if (mode === 'forgot') {
        setMode('reset');
        setNotice(result.message);
      } else {
        setMode('');
        onToggle?.(false);
        setNotice(result.message);
        onChanged?.();
      }
    } catch (e) {
      setError(e.message || 'Please try again.');
    } finally {
      setBusy(false);
    }
  }

  if (!mode) return (
    <div className="mt-3">
      {notice && <p role="status" className="text-sm font-semibold">{notice}</p>}
      <button type="button" className={link} onClick={() => open(token ? 'change' : 'forgot')}>
        {token ? 'Change password' : 'Forgot password?'}
      </button>
    </div>
  );

  return (
    <form key={mode} onSubmit={submit} className="mt-4 grid min-w-0 max-w-xl gap-4 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-4 text-sm font-semibold sm:p-6">
      <h3 className="text-lg font-black">{token ? 'Change password' : 'Reset password'}</h3>
      {mode === 'forgot' && (
        <label>{label} for recovery
          <input className={field} value={id} autoComplete="username" onChange={e => setId(e.target.value)} required maxLength={80} disabled={busy} />
        </label>
      )}
      {mode === 'change' && <label>Current password<input className={field} name="currentPassword" type="password" required autoComplete="current-password" /></label>}
      {mode === 'reset' && (
        <>
          <p role="status" className="font-normal leading-6">{notice} The code expires in 10 minutes. Wait a minute before requesting another.</p>
          <label>Email code<input className={field} name="code" inputMode="numeric" pattern="[0-9]{8}" maxLength={8} required autoComplete="one-time-code" /></label>
        </>
      )}
      {mode !== 'forgot' && (
        <>
          <label>New password (at least 10 characters)<input className={field} type="password" name="newPassword" autoComplete="new-password" minLength={10} maxLength={72} required /></label>
          <label>Confirm new password<input className={field} type="password" name="confirm" autoComplete="new-password" required /></label>
        </>
      )}
      {error && <p role="alert" className="text-red-700 dark:text-red-300">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" loading={busy}>{mode === 'forgot' ? 'Send email code' : 'Update password'}</Button>
        {mode === 'reset' && <Button variant="secondary" disabled={busy} onClick={() => open('forgot')}>Request another code</Button>}
        <Button variant="quiet" disabled={busy} onClick={() => open('')}>Cancel</Button>
      </div>
    </form>
  );
}
