import PortalDirectory from './PortalDirectory';
import { useEffect, useRef, useState } from 'react';
import { Check, Copy, KeyRound, UserRoundPlus, UsersRound } from 'lucide-react';
import { createPortalAccount } from '../../services/api';
import Button from '../Button';
import FormField from '../FormField';

const EMPTY_STUDENT = {
  fullName: '',
  email: '',
  phone: '',
  course: '',
  batch: '',
  enrollmentDate: '',
  address: '',
  notes: '',
};

const EMPTY_TEACHER = {
  fullName: '',
  email: '',
  phone: '',
  subjects: '',
  qualification: '',
  joiningDate: '',
  address: '',
  notes: '',
};

const inputClassName =
  'min-h-12 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--input)] px-3.5 py-3 text-base text-[var(--text-strong)] placeholder:text-[var(--text-muted)] focus:border-cyan-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/30 disabled:cursor-not-allowed disabled:opacity-60';

const accountForms = {
  student: {
    title: 'Create student login',
    button: 'Create student ID and password',
    fields: [
      { name: 'fullName', label: 'Student full name', required: true, autoComplete: 'name' },
      { name: 'email', label: 'Email', type: 'email', required: true, autoComplete: 'email' },
      { name: 'phone', label: 'Phone', type: 'tel', required: true, autoComplete: 'tel' },
      { name: 'course', label: 'Course', required: true },
      { name: 'batch', label: 'Batch or schedule' },
      { name: 'enrollmentDate', label: 'Enrollment date', type: 'date' },
      { name: 'address', label: 'Address', as: 'textarea' },
      { name: 'notes', label: 'Additional student details', as: 'textarea' },
    ],
  },
  teacher: {
    title: 'Create teacher login',
    button: 'Create teacher ID and password',
    fields: [
      { name: 'fullName', label: 'Teacher full name', required: true, autoComplete: 'name' },
      { name: 'email', label: 'Email', type: 'email', required: true, autoComplete: 'email' },
      { name: 'phone', label: 'Phone', type: 'tel', required: true, autoComplete: 'tel' },
      { name: 'subjects', label: 'Subjects or courses taught', required: true },
      { name: 'qualification', label: 'Qualifications' },
      { name: 'joiningDate', label: 'Joining date', type: 'date' },
      { name: 'address', label: 'Address', as: 'textarea' },
      { name: 'notes', label: 'Additional teacher details', as: 'textarea' },
    ],
  },
};

function validateAccount(type, values) {
  const errors = {};
  if (!values.fullName.trim()) errors.fullName = 'Enter a full name.';
  if (type === 'student' && !values.course.trim()) errors.course = 'Enter the student course.';
  if (type === 'teacher' && !values.subjects.trim()) errors.subjects = 'Enter the teacher subjects.';
  if (!values.email.trim()) errors.email = 'Enter the registered email.';
  if (values.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email.trim())) {
    errors.email = 'Enter a valid email address.';
  }
  const phoneDigits = values.phone.replace(/\D/g, '');
  if (!/^[\d+()\-.\s]+$/.test(values.phone.trim()) || phoneDigits.length < 7 || phoneDigits.length > 15) {
    errors.phone = 'Enter a valid phone number.';
  }
  return errors;
}

function AccountForm({ type, token, onCreated }) {
  const config = accountForms[type];
  const [values, setValues] = useState(type === 'student' ? EMPTY_STUDENT : EMPTY_TEACHER);
  const [errors, setErrors] = useState({});
  const [status, setStatus] = useState({ type: 'idle', message: '' });
  const [isSaving, setIsSaving] = useState(false);
  const submitLock = useRef(false);

  async function handleSubmit(event) {
    event.preventDefault();
    if (submitLock.current) return;

    const nextErrors = validateAccount(type, values);
    setErrors(nextErrors);
    setStatus({ type: 'idle', message: '' });
    if (Object.keys(nextErrors).length) {
      event.currentTarget.elements.namedItem(Object.keys(nextErrors)[0])?.focus();
      return;
    }

    const details = Object.fromEntries(
      Object.entries(values).map(([key, value]) => [key, value.trim()]),
    );
    submitLock.current = true;
    setIsSaving(true);
    setStatus({ type: 'loading', message: 'Creating the account and emailing login details…' });

    try {
      const credentials = await createPortalAccount(type, details, { token });
      onCreated({
        type,
        fullName: details.fullName,
        credentialId: credentials.credentialId,
        temporaryPassword: credentials.temporaryPassword,
      });
      setValues(type === 'student' ? EMPTY_STUDENT : EMPTY_TEACHER);
      setErrors({});
      setStatus(credentials.emailSent === true
        ? { type: 'success', message: 'Account created. Login details sent to ' + details.email + '.' }
        : { type: 'warning', message: 'Account created. Email to ' + details.email
            + ' could not be confirmed. Save the login details below and share them privately. Do not create another account.' });
    } catch (error) {
      setStatus({
        type: 'error',
        message: ['TIMEOUT', 'NETWORK_ERROR', 'INVALID_RESPONSE'].includes(error?.code)
          ? 'Could not confirm account creation. Check the registered inbox and existing accounts before trying again.'
          : error?.message || 'The account could not be created. Please try again.',
      });
    } finally {
      submitLock.current = false;
      setIsSaving(false);
    }
  }

  return (
    <section className="min-w-0 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6" aria-labelledby={type + '-account-heading'}>
      <div className="flex items-start gap-3">
        <div className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-cyan-500/10 text-cyan-700 dark:text-cyan-300">
          {type === 'student' ? <UserRoundPlus className="size-5" aria-hidden="true" /> : <UsersRound className="size-5" aria-hidden="true" />}
        </div>
        <div className="min-w-0">
          <h3 id={type + '-account-heading'} className="text-xl font-black text-[var(--text-strong)]">{config.title}</h3>
          <p className="mt-1 text-sm leading-6 text-[var(--text-muted)]">Check the email address carefully. The login ID and temporary password will be sent there automatically.</p>
        </div>
      </div>

      <form className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2" noValidate onSubmit={handleSubmit} aria-busy={isSaving}>
        {config.fields.map((field) => (
          <FormField key={field.name} id={type + '-' + field.name} label={field.label} required={field.required} error={errors[field.name]}>
            {(ariaProps) => {
              const sharedProps = {
                ...ariaProps,
                id: type + '-' + field.name,
                name: field.name,
                value: values[field.name],
                onChange: (event) => {
                  setValues((current) => ({ ...current, [field.name]: event.target.value }));
                  setErrors((current) => ({ ...current, [field.name]: undefined }));
                },
                disabled: isSaving,
                className: inputClassName,
                autoComplete: field.autoComplete,
              };
              return field.as === 'textarea'
                ? <textarea {...sharedProps} rows="3" maxLength="1000" />
                : <input {...sharedProps} type={field.type || 'text'} />;
            }}
          </FormField>
        ))}

        <div className="sm:col-span-2">
          {status.message ? (
            <p
              className={status.type === 'warning'
                ? 'mb-4 text-sm font-semibold text-amber-800 dark:text-amber-300'
                : status.type === 'error'
                ? 'mb-4 text-sm font-semibold text-red-700 dark:text-red-300'
                : status.type === 'success'
                  ? 'mb-4 text-sm font-semibold text-emerald-700 dark:text-emerald-300'
                  : 'mb-4 text-sm font-semibold text-[var(--text-muted)]'}
              role={['error', 'warning'].includes(status.type) ? 'alert' : 'status'}
            >
              {status.message}
            </p>
          ) : null}
          <Button type="submit" loading={isSaving} loadingLabel="Creating account…" disabled={!token}>
            <KeyRound className="size-4" aria-hidden="true" /> {config.button}
          </Button>
        </div>
      </form>
    </section>
  );
}

function CredentialNotice({ credentials, onDismiss }) {
  const [copyStatus, setCopyStatus] = useState('');
  const text = credentials.credentialId + '\n' + credentials.temporaryPassword;

  async function copyCredentials() {
    try {
      await navigator.clipboard.writeText(text);
      setCopyStatus('Credentials copied.');
    } catch {
      setCopyStatus('Clipboard access is unavailable. Copy the credentials from the fields above.');
    }
  }

  return (
    <section className="mt-6 rounded-xl border border-emerald-500/50 bg-emerald-500/10 p-5" aria-labelledby="new-account-credentials">
      <div className="flex items-start gap-3">
        <Check className="mt-0.5 size-5 shrink-0 text-emerald-700 dark:text-emerald-300" aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <h3 id="new-account-credentials" className="font-black text-[var(--text-strong)]">
            {credentials.type === 'student' ? 'Student' : 'Teacher'} credentials for {credentials.fullName}
          </h3>
          <p className="mt-1 text-sm text-[var(--text-muted)]">Keep these details private. The temporary password is available below until it is changed or reset.</p>
          <dl className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <dt className="text-xs font-bold uppercase tracking-wide text-[var(--text-muted)]">Login ID</dt>
              <dd className="mt-1 break-all font-mono font-bold text-[var(--text-strong)]">{credentials.credentialId}</dd>
            </div>
            <div>
              <dt className="text-xs font-bold uppercase tracking-wide text-[var(--text-muted)]">Temporary password</dt>
              <dd className="mt-1 break-all font-mono font-bold text-[var(--text-strong)]">{credentials.temporaryPassword}</dd>
            </div>
          </dl>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <Button variant="secondary" onClick={copyCredentials}>
              <Copy className="size-4" aria-hidden="true" /> Copy credentials
            </Button>
            <Button variant="quiet" onClick={onDismiss}>Hide credentials</Button>
            {copyStatus ? <span className="text-sm font-semibold text-[var(--text-muted)]" role="status">{copyStatus}</span> : null}
          </div>
        </div>
      </div>
    </section>
  );
}

export default function PortalAccountForms({ sessionToken }) {
  const [credentials, setCredentials] = useState(null);
  const [createdIds, setCreatedIds] = useState({});
  function onCreated(details) {
    setCredentials(details);
    setCreatedIds(previous => ({ ...previous, [details.type]: details.credentialId }));
  }
  useEffect(() => {
    if (!credentials) return;
    const hide = () => setCredentials(null);
    const timer = setTimeout(hide, 60000);
    document.addEventListener('visibilitychange', hide);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', hide);
    };
  }, [credentials]);

  return (
    <section className="mt-8 min-w-0 [overflow-wrap:anywhere]" aria-labelledby="portal-accounts-heading">
      <div className="mb-5">
        <p className="eyebrow">Student and teacher access</p>
        <h2 id="portal-accounts-heading" className="mt-2 text-2xl font-black text-[var(--text-strong)]">Create portal logins</h2>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-[var(--text-muted)]">
          Each account holder receives their login details and portal link at the email you enter.
        </p>
      </div>
      <div className="grid min-w-0 gap-5 xl:grid-cols-2">
        <AccountForm type="student" token={sessionToken} onCreated={onCreated} />
        <AccountForm type="teacher" token={sessionToken} onCreated={onCreated} />
      </div>
      {credentials ? <CredentialNotice credentials={credentials} onDismiss={() => setCredentials(null)} /> : null}
      <div className="grid min-w-0 grid-cols-1 items-start gap-x-5 xl:grid-cols-2">
        {['student', 'teacher'].map(type => (
          <PortalDirectory key={type + (createdIds[type] || '')} token={sessionToken} type={type} />
        ))}
      </div>
    </section>
  );
}
