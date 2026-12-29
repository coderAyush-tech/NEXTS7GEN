export const inputClassName =
  'min-h-12 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--input)] px-3.5 py-3 text-base text-[var(--text-strong)] placeholder:text-[var(--text-muted)] focus:border-cyan-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/30 disabled:cursor-not-allowed disabled:opacity-60';

export const accountForms = {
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
      { name: 'batches', label: 'Assigned batches (one exact batch name per line)', as: 'textarea' },
      { name: 'qualification', label: 'Qualifications' },
      { name: 'joiningDate', label: 'Joining date', type: 'date' },
      { name: 'address', label: 'Address', as: 'textarea' },
      { name: 'notes', label: 'Additional teacher details', as: 'textarea' },
    ],
  },
};

export function validateAccount(type, values) {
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
