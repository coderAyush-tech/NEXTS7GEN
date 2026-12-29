import { useEffect, useState } from 'react';
import { ChevronDown, Search } from 'lucide-react';
import { studentDirectory } from '../../services/api';
import Button from '../Button';

function StudentAccess({ id, token }) {
  const [access, setAccess] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    studentDirectory({ id, token, signal: controller.signal })
      .then(setAccess)
      .catch(e => { if (!controller.signal.aborted) setError(e.message); });
    return () => controller.abort();
  }, [id, token]);
  return (
    <div className="grid min-w-0 gap-4 bg-[var(--surface-muted)] p-4 text-sm sm:grid-cols-2">
      <div><p className="font-semibold">Student ID</p><code className="break-all">{id}</code></div>
      <div aria-live="polite">
        {error ? <p role="alert">{error}</p> : !access ? 'Checking credentials…' : access.temporaryPassword
          ? <><p className="font-semibold">Temporary password</p><code className="break-all">{access.temporaryPassword}</code></>
          : 'No temporary password available. The student can use Forgot password.'}
      </div>
    </div>
  );
}

export default function StudentDirectory({ token, createdId }) {
  const [filter, setFilter] = useState('');
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState('');
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [refresh, setRefresh] = useState(0);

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
      studentDirectory({ token, search: filter.trim(), page, signal: controller.signal })
        .then(data => { if (!controller.signal.aborted) setResult(data); })
        .catch(e => { if (!controller.signal.aborted) setError(e.message); });
    }, filter ? 300 : 0);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [token, filter, page, refresh, createdId]);

  return (
    <section className="mt-6 min-w-0 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-6" aria-labelledby="student-directory">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 id="student-directory" className="text-xl font-black">Student logins</h3>
          <p className="mt-1 text-sm text-[var(--text-muted)]">Select a name to see the ID and any active temporary password.</p>
        </div>
        <label className="flex min-h-12 w-full min-w-0 items-center gap-2 rounded-lg border border-[var(--border-strong)] px-3 sm:max-w-xs">
          <Search size={18} aria-hidden="true" />
          <input aria-label="Search students" type="search" placeholder="Search by name or ID" maxLength={80}
            className="min-w-0 flex-1 bg-transparent py-3 text-base" value={filter}
            onChange={e => { setFilter(e.target.value); setPage(0); }} />
        </label>
      </div>
      <div className="mt-4 divide-y divide-[var(--border)] border-y border-[var(--border)]">
        {error ? <p className="py-4 text-sm">{error}</p> : !result ? <p className="py-4">Loading students…</p>
          : !result.students?.length ? <p className="py-4">No students found.</p>
          : result.students.map(({ id, profile }) => (
            <div key={id}>
              <button type="button" aria-expanded={selected === id} onClick={() => setSelected(selected === id ? '' : id)}
                className="flex w-full items-center justify-between gap-3 rounded-lg px-2 py-4 text-left hover:bg-[var(--surface-muted)]">
                <span className="min-w-0 [overflow-wrap:anywhere]">
                  <strong>{profile.fullName}</strong>
                  <span className="block text-sm text-[var(--text-muted)]">{[profile.course, profile.batch].filter(Boolean).join(' · ')}</span>
                </span>
                <ChevronDown aria-hidden="true" className={'size-5 shrink-0 ' + (selected === id ? 'rotate-180' : '')} />
              </button>
              {selected === id && <StudentAccess id={id} token={token} />}
            </div>
          ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button variant="quiet" onClick={() => setRefresh(n => n + 1)}>Refresh students</Button>
        {page > 0 && <Button variant="secondary" onClick={() => setPage(page - 1)}>Previous</Button>}
        {result?.hasMore && <Button variant="secondary" onClick={() => setPage(page + 1)}>Next</Button>}
      </div>
    </section>
  );
}
