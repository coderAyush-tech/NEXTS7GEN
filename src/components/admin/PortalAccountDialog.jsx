import { useEffect, useRef, useState } from 'react';
import { Pencil, Trash2 } from 'lucide-react';
import { managePortalAccount } from '../../services/api';
import AccountFields from './AccountFields';
import { accountForms, validateAccount } from './portalFormConfig';
import Button from '../Button';

export default function PortalAccountDialog({ type, token, action, onClose, onDone }) {
  const { id, name, mode } = action;
  const deleting = mode === 'delete';
  const dialog = useRef(null);
  const lock = useRef(false);
  const [original, setOriginal] = useState(null);
  const [values, setValues] = useState(null);
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const element = dialog.current;
    element.showModal();
    return () => element.close();
  }, []);

  useEffect(() => {
    if (deleting) return;
    const controller = new AbortController();
    managePortalAccount(type, id, { token, signal: controller.signal })
      .then(data => {
        if (controller.signal.aborted) return;
        setOriginal(data);
        setValues(Object.fromEntries(accountForms[type].fields.map(({ name }) => {
          const value = data.profile[name];
          return [name, Array.isArray(value) ? value.join(', ') : value ?? ''];
        })));
      })
      .catch(e => { if (!controller.signal.aborted) setError(e.message); });
    return () => controller.abort();
  }, [deleting, id, token, type]);

  async function submit(event) {
    event.preventDefault();
    if (lock.current || (!deleting && !values)) return;
    let body;
    if (!deleting) {
      const invalid = validateAccount(type, values);
      setErrors(invalid);
      if (Object.keys(invalid).length) {
        event.currentTarget.elements.namedItem(Object.keys(invalid)[0])?.focus();
        return;
      }
      body = Object.fromEntries(Object.entries(values).map(([field, value]) => [field, value.trim()]));
      const subjects = original.profile.subjects;
      if (Array.isArray(subjects)) {
        body.subjects = body.subjects === subjects.join(', ') ? subjects : body.subjects.split(',').map(s => s.trim()).filter(Boolean);
      }
    }
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      const response = await managePortalAccount(type, id, { token, method: deleting ? 'DELETE' : 'PUT', body });
      onDone(deleting ? name + ' was deleted.' : body.fullName + ' was updated.'
        + (response?.temporaryRevoked ? ' Use Forgot password with the new email to sign in.' : ''));
    } catch (e) {
      setError(e.status === 404 ? 'Account no longer exists. Close and refresh the list.' : e.message);
      setBusy(false);
      lock.current = false;
    }
  }

  return (
    <dialog ref={dialog} aria-labelledby="account-dialog-title"
      onCancel={event => { event.preventDefault(); if (!busy) onClose(); }}
      className={'m-auto max-h-[90dvh] w-[calc(100%-2rem)] overflow-y-auto rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-0 text-[var(--text-strong)] shadow-xl backdrop:bg-slate-950/60 ' + (deleting ? 'max-w-md' : 'max-w-2xl')}>
      <form onSubmit={submit} noValidate className="min-w-0 [overflow-wrap:anywhere]">
        <div className="p-5 sm:p-7">
          <div className="flex items-center gap-3">
            {deleting ? <Trash2 className="shrink-0 text-red-500" /> : <Pencil className="shrink-0 text-cyan-600" />}
            <h2 id="account-dialog-title" className="text-xl font-black">{deleting ? 'Delete ' + type + ' account?' : 'Edit ' + type + ' details'}</h2>
          </div>
          <p className="mt-4 font-bold">{name}</p>
          <code className="block break-all text-sm text-[var(--text-muted)]">{id}</code>
          {deleting ? (
            <p className="mt-5 text-sm leading-6">This permanently removes the profile and portal access. {type === 'student' && 'Private files, leave requests and attendance will also be deleted. '}This action cannot be undone.</p>
          ) : values ? (
            <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <AccountFields token={token} prefix={'edit-' + type} type={type} values={values} setValues={setValues}
                errors={errors} setErrors={setErrors} isSaving={busy} />
              {values.email.trim() !== original.profile.email && (
                <p role="status" className="rounded-lg bg-amber-500/10 p-3 text-sm text-amber-900 dark:text-amber-200 sm:col-span-2">
                  Changing email signs out this {type} and invalidates previous reset codes. Future codes go to the new address.
                  {original.hasTemporaryPassword && ' The temporary password will expire. Use Forgot password to sign in.'}
                </p>
              )}
            </div>
          ) : !error && <p className="mt-5" role="status">Loading details…</p>}
          {error && <p role="alert" className="mt-4 text-sm font-semibold text-red-700 dark:text-red-300">{error}</p>}
        </div>
        <div className="sticky bottom-0 flex flex-wrap justify-end gap-2 border-t border-[var(--border)] bg-[var(--surface)] p-4">
          <Button variant="secondary" onClick={onClose} disabled={busy}>Cancel</Button>
          <Button type="submit" variant={deleting ? 'danger' : 'primary'} disabled={!deleting && !values}
            loading={busy} loadingLabel={deleting ? 'Deleting…' : 'Saving…'}>
            {deleting ? 'Delete account' : 'Save changes'}
          </Button>
        </div>
      </form>
    </dialog>
  );
}
