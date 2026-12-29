import FormField from '../FormField';
import { accountForms, inputClassName } from './portalFormConfig';

export default function AccountFields({ type, values, setValues, errors, setErrors, isSaving, prefix = type }) {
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
              ? <textarea {...sharedProps} rows="3" maxLength="1000" />
              : <input {...sharedProps} type={field.type || 'text'} />;
          }}
        </FormField>
      ))}
    </>
  );
}
