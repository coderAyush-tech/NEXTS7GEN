import { useEffect, useState } from 'react';
import PortalAccountDialog from './PortalAccountDialog';
import { ChevronDown, Pencil, Search, Trash2 } from 'lucide-react';
import { portalDirectory } from '../../services/api';
import Button from '../Button';

function AccountAccess({ type, label, id, token }) {
  const [access, setAccess] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    portalDirectory({ type, id, token, signal: controller.signal })
      .then(setAccess)
      .catch(e => { if (!controller.signal.aborted) setError(e.message); });
    return () => controller.abort();
  }, [type, id, token]);
  return (
    <div className="grid min-w-0 grid-cols-1 gap-4 bg-[var(--surface-muted)] p-4 text-sm sm:grid-cols-2">
      <div><p className="font-semibold">{label} ID</p><code className="break-all">{id}</code></div>
      <div aria-live="polite">
        {error ? <p role="alert">{error}</p> : !access ? 'Checking credentials…' : access.temporaryPassword
          ? <><p className="font-semibold">Temporary password</p><code className="break-all">{access.temporaryPassword}</code></>
          : 'No temporary password available. The ' + type + ' can use Forgot password.'}
      </div>
    </div>
  );
}

export default function PortalDirectory({ token, type, onChanged }) {
  const label = type === 'teacher' ? 'Teacher' : 'Student';
  const plural = type + 's';
  const [filter, setFilter] = useState('');
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState('');
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [refresh, setRefresh] = useState(0);
  const [action, setAction] = useState(null);
  const [notice, setNotice] = useState('');

  function open(mode, id, name) {
    setSelected('');
    setNotice('');
    setAction({ mode, id, name });
  }

  function finish(message) {
    onChanged?.(action.id);
    if (action.mode === 'delete' && result[plural].length === 1 && page > 0) setPage(page - 1);
    setAction(null);
    setNotice(message);
    setRefresh(n => n + 1);
  }

  useEffect(() => {
    const hide = () => setSelected('');
    const timer = selected && setTimeout(hide, 60000);
    document.addEventListener('visibilitychange', hide);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', hide);
    };
  }, [selected]);

  useEffect(() => {
    const controller = new AbortController();
    setError('');
    setResult(null);
    setSelected('');
    const timer = setTimeout(() => {
      portalDirectory({ type, token, search: filter.trim(), page, signal: controller.signal })
        .then(data => { if (!controller.signal.aborted) setResult(data); })
        .catch(e => { if (!controller.signal.aborted) setError(e.message); });
    }, filter ? 300 : 0);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [token, type, filter, page, refresh]);

  return (
    <section className="mt-6 min-w-0 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-6" aria-labelledby={type + '-directory'}>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 id={type + '-directory'} className="text-xl font-black">{label} logins</h3>
          <p className="mt-1 text-sm text-[var(--text-muted)]">Select a name to see the ID and any active temporary password.</p>
        </div>
        <label className="flex min-h-12 w-full min-w-0 items-center gap-2 rounded-lg border border-[var(--border-strong)] px-3 sm:max-w-xs">
          <Search size={18} aria-hidden="true" />
          <input aria-label={'Search ' + plural} type="search" placeholder="Search by name or ID" maxLength={80}
            className="min-w-0 flex-1 bg-transparent py-3 text-base" value={filter}
            onChange={e => { setFilter(e.target.value); setPage(0); }} />
        </label>
      </div>
      {notice && <p role="status" className="mt-4 text-sm font-semibold text-emerald-700 dark:text-emerald-300">{notice}</p>}
      {action && <PortalAccountDialog type={type} token={token} action={action} onClose={() => setAction(null)} onDone={finish} />}
      <div className="mt-4 divide-y divide-[var(--border)] border-y border-[var(--border)]">
        {error ? <p className="py-4 text-sm">{error}</p> : !result ? <p className="py-4">Loading {plural}…</p>
          : !result[plural]?.length ? <p className="py-4">No {plural} found.</p>
          : result[plural].map(({ id, profile }) => (
            <div key={id}>
              <div className="flex flex-col gap-1 py-2 sm:flex-row sm:items-center sm:gap-2">
                <button type="button" aria-expanded={selected === id} onClick={() => setSelected(selected === id ? '' : id)}
                  className="flex min-w-0 flex-1 items-center justify-between gap-3 rounded-lg px-2 py-3 text-left hover:bg-[var(--surface-muted)]">
                  <span className="min-w-0 [overflow-wrap:anywhere]">
                    <strong>{profile.fullName}</strong>
                    <span className="block text-sm text-[var(--text-muted)]">
                      {type === 'teacher'
                        ? [[profile.subjects].flat().filter(Boolean).join(', '), profile.batches?.split(/\r?\n/).join(', ')].filter(Boolean).join(' · ')
                        : [profile.course, profile.batch].filter(Boolean).join(' · ')}
                    </span>
                  </span>
                  <ChevronDown aria-hidden="true" className={'size-5 shrink-0 ' + (selected === id ? 'rotate-180' : '')} />
                </button>
                <div className="flex shrink-0 flex-wrap gap-1">
                  <Button variant="quiet" className="px-3" aria-label={'Edit ' + profile.fullName}
                    onClick={() => open('edit', id, profile.fullName)}>
                    <Pencil size={15} aria-hidden="true" /> Edit
                  </Button>
                  <Button variant="danger" className="px-3" aria-label={'Delete ' + profile.fullName}
                    onClick={() => open('delete', id, profile.fullName)}>
                    <Trash2 size={15} aria-hidden="true" /> Delete
                  </Button>
                </div>
              </div>
              {selected === id && <AccountAccess type={type} label={label} id={id} token={token} />}
            </div>
          ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button variant="quiet" onClick={() => setRefresh(n => n + 1)}>Refresh {plural}</Button>
        {page > 0 && <Button variant="secondary" onClick={() => setPage(page - 1)}>Previous</Button>}
        {result?.hasMore && <Button variant="secondary" onClick={() => setPage(page + 1)}>Next</Button>}
      </div>
    </section>
  );
}
