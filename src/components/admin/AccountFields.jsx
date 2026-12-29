import { useState } from 'react';
import { availableBatches } from '../../services/api';
import FormField from '../FormField';
import { accountForms, inputClassName } from './portalFormConfig';

export default function AccountFields({ token, type, values, setValues, errors, setErrors, isSaving, prefix = type }) {
  const [choices, setChoices] = useState(null);
  const [message, setMessage] = useState('');
  async function load() {
    setMessage('Loading batches…');
    try {
      const names = await availableBatches(token);
      setChoices(names);
      setMessage(names.length ? '' : 'No student batches yet. Enter names above.');
    } catch {
      setMessage('Unable to load batches. Try again.');
    }
  }
  const selected = values.batches?.split(/\r?\n/).map(s => s.trim()).filter(Boolean) || [];
  return (
    <>
      {accountForms[type].fields.map((field) => (
        <FormField key={field.name} id={prefix + '-' + field.name} label={field.label} required={field.required} error={errors[field.name]}>
          {(ariaProps) => {
            const sharedProps = {
              ...ariaProps,
              id: prefix + '-' + field.name,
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
              ? <textarea {...sharedProps} rows="3" maxLength={field.name === 'batches' ? 4000 : 1000} />
              : <input {...sharedProps} maxLength={field.name === 'batch' ? 160 : undefined} type={field.type || 'text'} />;
          }}
        </FormField>
      ))}
      {type === 'teacher' && <fieldset className="sm:col-span-2" disabled={isSaving}>
        <p className="mb-2 text-sm">Use a unique name for each batch. Assigned teachers can access its students, submissions and results.</p>
        <button type="button" className="font-bold underline" onClick={load}>Choose existing student batches</button>
        {message && <p role="status">{message}</p>}
        <div className="flex flex-wrap gap-x-5">
          {choices?.map(batch => <label key={batch} className="flex items-center gap-2 py-2">
            <input type="checkbox" checked={selected.includes(batch)} onChange={e => {
              const next = e.target.checked ? [...selected, batch] : selected.filter(s => s !== batch);
              setValues(current => ({ ...current, batches: next.join('\n') }));
            }} />{batch}
          </label>)}
        </div>
      </fieldset>}
    </>
  );
}
