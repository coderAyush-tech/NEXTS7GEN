import { useEffect, useRef, useState } from 'react';
import { ArrowRight, LogOut, UserRound, UsersRound } from 'lucide-react';
import PasswordPanel from '../components/PasswordPanel';
import { Link, useLocation } from 'react-router-dom';
import Button from '../components/Button';
import FormField from '../components/FormField';
import { fetchPortalProfile, loginPortal } from '../services/api';

const INPUT_CLASS =
  'min-h-12 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--input)] px-3.5 py-3 text-base text-[var(--text-strong)] placeholder:text-[var(--text-muted)] focus:border-cyan-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/30 disabled:cursor-not-allowed disabled:opacity-60';

const PROFILE_FIELDS = {
  student: [
    ['studentId', 'Student ID'],
    ['fullName', 'Full name'],
    ['email', 'Email'],
    ['phone', 'Phone'],
    ['course', 'Course'],
    ['batch', 'Batch'],
    ['enrollmentDate', 'Enrollment date'],
    ['address', 'Address'],
    ['status', 'Status'],
    ['notes', 'Additional details'],
  ],
  teacher: [
    ['teacherId', 'Teacher ID'],
    ['fullName', 'Full name'],
    ['email', 'Email'],
    ['phone', 'Phone'],
    ['subjects', 'Subjects or courses'],
    ['qualification', 'Qualifications'],
    ['joiningDate', 'Joining date'],
    ['address', 'Address'],
    ['status', 'Status'],
    ['notes', 'Additional details'],
  ],
};

function profileValue(value) {
  if (Array.isArray(value)) {
    return value
      .map((item) => typeof item === 'string' ? item.trim() : '')
      .filter(Boolean)
      .join(', ');
  }
  if (typeof value === 'string') return value.trim();
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  if (typeof value === 'boolean') return value ? 'Active' : 'Inactive';
  return '';
}

function ProfileDetails({ type, profile }) {
  const fields = PROFILE_FIELDS[type]
    .map(([key, label]) => ({ key, label, value: profileValue(profile?.[key]) }))
    .filter((field) => field.value);

  return (
    <dl className="mt-6 grid gap-0 border-t border-[var(--border)] sm:grid-cols-2 sm:gap-x-8">
      {fields.map((field) => (
        <div key={field.key} className="min-w-0 border-b border-[var(--border)] py-4">
          <dt className="font-mono text-xs font-bold uppercase tracking-[0.12em] text-[var(--text-muted)]">{field.label}</dt>
          <dd className="mt-1 whitespace-pre-wrap break-words text-sm font-semibold text-[var(--text-strong)]">{field.value}</dd>
        </div>
      ))}
      {fields.length === 0 ? (
        <p className="py-5 text-sm text-[var(--text-muted)]">No profile details were returned for this account.</p>
      ) : null}
    </dl>
  );
}

function PortalContent({ type }) {
  const isStudent = type === 'student';
  const label = isStudent ? 'Student' : 'Teacher';
  const otherType = isStudent ? 'teacher' : 'student';
  const otherLabel = isStudent ? 'Teacher' : 'Student';
  const Icon = isStudent ? UserRound : UsersRound;
  const idLabel = isStudent ? 'Student ID' : 'Teacher ID';
  const [sessionToken, setSessionToken] = useState('');
  const [recovering, setRecovering] = useState(false);
  const [notice, setNotice] = useState('');
  const loginRequest = useRef(null);
  const [profile, setProfile] = useState(null);
  const [credentialId, setCredentialId] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isLoadingProfile, setIsLoadingProfile] = useState(false);
  const submitLock = useRef(false);

  // Sessions exist only in this history entry. Never restore a profile from storage.
  useEffect(() => {
    try {
      sessionStorage.removeItem('next7gen.student.token');
      sessionStorage.removeItem('next7gen.teacher.token');
    } catch { /* Storage can be disabled. */ }
    function leave() {
      loginRequest.current?.abort();
      setSessionToken('');
      setPassword('');
      setCredentialId('');
      setProfile(null);
    }
    window.addEventListener('pagehide', leave);
    window.addEventListener('popstate', leave);
    return () => {
      loginRequest.current?.abort();
      window.removeEventListener('pagehide', leave);
      window.removeEventListener('popstate', leave);
    };
  }, []);

  useEffect(() => {
    if (!sessionToken) {
      setProfile(null);
      setIsLoadingProfile(false);
      return undefined;
    }

    const controller = new AbortController();
    let active = true;
    setIsLoadingProfile(true);
    setError('');

    fetchPortalProfile(type, { token: sessionToken, signal: controller.signal })
      .then((result) => {
        if (active) setProfile(result);
      })
      .catch((requestError) => {
        if (!active || controller.signal.aborted) return;
        setSessionToken('');
        setProfile(null);
        setError(requestError?.message || 'Your session could not be verified. Sign in again.');
      })
      .finally(() => {
        if (active) setIsLoadingProfile(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [sessionToken, type]);

  async function handleSubmit(event) {
    event.preventDefault();
    if (submitLock.current || isSubmitting) return;

    const normalizedId = credentialId.trim();
    if (!normalizedId || !password) {
      setError('Enter your ID and password.');
      return;
    }

    submitLock.current = true;
    setIsSubmitting(true);
    setError('');

    try {
      setNotice('');
      const controller = new AbortController();
      loginRequest.current = controller;
      const result = await loginPortal(type, { credentialId: normalizedId, password }, { signal: controller.signal, timeoutMs: 120000 });
      if (controller.signal.aborted) return;
      setProfile(null);
      setSessionToken(result.token);
      setPassword('');
    } catch (loginError) {
      setError(loginError?.message || 'Sign in failed. Check your ID and password.');
    } finally {
      submitLock.current = false;
      setIsSubmitting(false);
    }
  }

  function handleLogout() {
    setCredentialId('');
    setSessionToken('');
    setProfile(null);
    setPassword('');
    setError('');
  }

  return (
    <div className="page-section [overflow-wrap:anywhere]">
      <section className="site-container max-w-5xl" aria-labelledby="portal-heading">
        <div className="editorial-heading-grid border-b border-[var(--border-strong)] pb-10 sm:pb-12">
          <div>
            <p className="eyebrow">{label} portal</p>
            <h1 id="portal-heading" className="page-title mt-4">{label} login and profile</h1>
          </div>
          <div className="max-w-xl lg:justify-self-end lg:pt-9">
            <p className="text-base leading-7 text-[var(--text)] sm:text-lg">
              Sign in with the {label.toLowerCase()} ID and password. Leaving this page signs you out.
            </p>
            <p className="mt-4 text-sm leading-6 text-[var(--text-muted)]">
              Need the other portal? <Link className="font-bold text-cyan-700 underline underline-offset-4 dark:text-cyan-300" to={'/' + otherType + '-login'}>{otherLabel} login</Link>
            </p>
          </div>
        </div>

        {isLoadingProfile ? (
          <div className="mt-10 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-6" role="status" aria-live="polite">
            Loading your profile…
          </div>
        ) : profile ? (
          <section className="mt-10 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-8" aria-labelledby="profile-heading">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--border-strong)] pb-6">
              <div className="flex min-w-0 items-start gap-3">
                <div className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-cyan-500/10 text-cyan-700 dark:text-cyan-300">
                  <Icon className="size-5" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <p className="eyebrow">Your account</p>
                  <h2 id="profile-heading" className="mt-2 break-words text-2xl font-black text-[var(--text-strong)]">
                    {profileValue(profile.fullName) || label + ' profile'}
                  </h2>
                </div>
              </div>
              <Button variant="secondary" onClick={handleLogout}>
                <LogOut className="size-4" aria-hidden="true" /> Sign out
              </Button>
            </div>
            <ProfileDetails type={type} profile={profile} />
            <PasswordPanel type={type} token={sessionToken} onChanged={() => {
              handleLogout();
              setNotice('Password updated. Sign in with your new password.');
            }} />
          </section>
        ) : (
          <section className="mt-10 grid min-w-0 gap-8 border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-8 lg:grid-cols-[minmax(0,1fr)_minmax(14rem,0.55fr)]" aria-label={recovering ? "Password recovery" : label + " sign in"}>
            <div className="min-w-0">
              <div hidden={recovering}>
              <h2 id="portal-signin-heading" className="text-2xl font-black text-[var(--text-strong)]">{label} sign in</h2>
              <p className="mt-2 text-sm leading-6 text-[var(--text-muted)]">First visit? Use the temporary password from your institute.</p>

              {notice && <p role="status" className="mt-4 text-sm font-semibold">{notice}</p>}
              <form className="mt-6 grid min-w-0 max-w-xl gap-5" noValidate onSubmit={handleSubmit} aria-busy={isSubmitting}>
                <FormField id={type + '-login-id'} label={idLabel} required>
                  {(ariaProps) => (
                    <input
                      {...ariaProps}
                      id={type + '-login-id'}
                      name="credentialId"
                      value={credentialId}
                      onChange={(event) => setCredentialId(event.target.value)}
                      className={INPUT_CLASS}
                      autoComplete="username"
                      autoCapitalize="none"
                      spellCheck="false"
                      disabled={isSubmitting}
                    />
                  )}
                </FormField>
                <FormField id={type + '-login-password'} label="Password" required>
                  {(ariaProps) => (
                    <input
                      {...ariaProps}
                      id={type + '-login-password'}
                      name="password"
                      type="password"
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                      className={INPUT_CLASS}
                      autoComplete="current-password"
                      disabled={isSubmitting}
                    />
                  )}
                </FormField>
                {error ? <p className="text-sm font-semibold text-red-700 dark:text-red-300" role="alert">{error}</p> : null}
                <Button type="submit" loading={isSubmitting} loadingLabel="Signing in…">
                  <ArrowRight className="size-4" aria-hidden="true" /> Sign in to {label.toLowerCase()} portal
                </Button>
              </form>
              </div>
              <PasswordPanel type={type} initialId={credentialId} onToggle={active => {
                setRecovering(active);
                setPassword('');
                setNotice('');
                setError('');
              }} />
            </div>

            <aside className="self-start border-t-4 border-cyan-500 bg-[var(--surface-muted)] p-5">
              <Icon className="size-6 text-cyan-700 dark:text-cyan-300" aria-hidden="true" />
              <h3 className="mt-4 font-black text-[var(--text-strong)]">Login help</h3>
              <p className="mt-2 text-sm leading-6 text-[var(--text-muted)]">
                Use Forgot password to get a code at your registered email. Contact the institute if you need your ID.
              </p>
            </aside>
          </section>
        )}
      </section>
    </div>
  );
}

export default function PortalPage({ type }) {
  const location = useLocation();
  return <PortalContent key={type + location.key} type={type} />;
}
