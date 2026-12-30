import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, useNavigate } from 'react-router-dom';
import AdmissionPage from './AdmissionPage';
import useCourses from '../hooks/useCourses';
import { submitAdmission } from '../services/api';

vi.mock('../hooks/useCourses', () => ({ default: vi.fn() }));
vi.mock('../services/api', () => ({ submitAdmission: vi.fn() }));

const retry = vi.fn();
const courses = [
  {
    id: 1, name: 'React & Node',
    oneTimePlan: { paymentsPaise: [950000], discountPaise: 50000 },
    monthlyPlan: { paymentsPaise: [500000, 500000] },
  },
  { id: 2, name: 'Java Full Stack' },
];

function renderPage(initialEntry = '/admission') {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <AdmissionPage />
    </MemoryRouter>,
  );
}

function ChangeCourseUrl() {
  const navigate = useNavigate();
  return <button onClick={() => navigate('/admission?course=Java%20Full%20Stack')}>Change course URL</button>;
}

async function completeValidForm(user, overrides = {}) {
  const values = {
    name: 'Ada Lovelace',
    email: 'ada@example.com',
    phone: '+91 98765 43210',
    course: 'Java Full Stack',
    message: 'Please share the next batch date.',
    ...overrides,
  };

  await user.type(screen.getByLabelText(/full name/i), values.name);
  await user.type(screen.getByLabelText(/^email/i), values.email);
  await user.type(screen.getByLabelText(/^phone/i), values.phone);
  await user.selectOptions(screen.getByLabelText(/^course/i), values.course);
  if (values.message) await user.type(screen.getByLabelText(/^message/i), values.message);
}

beforeEach(() => {
  retry.mockReset();
  useCourses.mockReset();
  submitAdmission.mockReset();
  useCourses.mockReturnValue({
    courses,
    status: 'success',
    error: null,
    retry,
  });
});

describe('AdmissionPage accessibility and course loading', () => {
  it('shows the discount, both monthly dues and a failed confirmation without inviting a retry', async () => {
    const user = userEvent.setup();
    submitAdmission.mockResolvedValue({ studentEmailSent: false });
    renderPage('/admission?course=React%20%26%20Node');
    expect(screen.getByRole('radio', { name: /5% off.*₹9,500.*₹500/ })).toBeChecked();
    await user.click(screen.getByRole('radio', { name: /Month 1 ₹5,000.*Month 2 ₹5,000/ }));
    fireEvent.change(screen.getByLabelText(/full name/i), { target: { value: 'Test Student' } });
    fireEvent.change(screen.getByLabelText(/^email/i), { target: { value: 'test@example.com' } });
    fireEvent.change(screen.getByLabelText(/^phone/i), { target: { value: '9876543210' } });
    await user.click(screen.getByRole('button', { name: 'Submit application' }));
    expect(await screen.findByText(/confirmation email could not be sent/i)).toBeVisible();
    expect(submitAdmission.mock.calls[0][0].payment).toBe('Installments (2 Months)');
  });

  it('updates the selected course when the URL changes on the same page', async () => {
    render(
      <MemoryRouter initialEntries={['/admission?course=React%20%26%20Node']}>
        <AdmissionPage />
        <ChangeCourseUrl />
      </MemoryRouter>,
    );
    expect(screen.getByLabelText(/^course/i)).toHaveValue('React & Node');
    fireEvent.click(screen.getByRole('button', { name: 'Change course URL' }));
    await waitFor(() => expect(screen.getByLabelText(/^course/i)).toHaveValue('Java Full Stack'));
  });

  it('explains an empty catalogue and lets the student refresh', () => {
    useCourses.mockReturnValue({ courses: [], status: 'success', retry });
    renderPage();
    expect(screen.getByText('No courses are currently available for admission.')).toBeVisible();
    expect(screen.getByLabelText(/^course/i)).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Submit application' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Refresh courses' }));
    expect(retry).toHaveBeenCalledOnce();
  });

  it('rejects malformed email and counts only valid required details', async () => {
    renderPage();
    fireEvent.change(screen.getByLabelText(/full name/i), { target: { value: 'Ada' } });
    fireEvent.change(screen.getByLabelText(/^email/i), { target: { value: 'a@b@c.com' } });
    fireEvent.change(screen.getByLabelText(/^phone/i), { target: { value: '1234567890' } });
    fireEvent.change(screen.getByLabelText(/^course/i), { target: { value: 'React & Node' } });
    expect(screen.getByText('3/4 complete')).toBeVisible();
    fireEvent.submit(screen.getByRole('button', { name: 'Submit application' }).closest('form'));
    expect(await screen.findByText('Enter a valid email address.')).toBeVisible();
    expect(submitAdmission).not.toHaveBeenCalled();
  });

  it('connects every visible form label and reports validation errors on its controls', async () => {
    const user = userEvent.setup();
    renderPage();

    const name = screen.getByLabelText(/full name/i);
    const email = screen.getByLabelText(/^email/i);
    const phone = screen.getByLabelText(/^phone/i);
    const course = screen.getByLabelText(/^course/i);
    const message = screen.getByLabelText(/^message/i);

    expect(name).toHaveAttribute('name', 'name');
    expect(email).toHaveAttribute('name', 'email');
    expect(phone).toHaveAttribute('name', 'phone');
    expect(course).toHaveAttribute('name', 'course');
    expect(message).toHaveAttribute('name', 'message');
    expect(name).toHaveAttribute('aria-required', 'true');
    expect(email).toHaveAttribute('aria-required', 'true');
    expect(phone).toHaveAttribute('aria-required', 'true');
    expect(course).toHaveAttribute('aria-required', 'true');
    expect(message).not.toHaveAttribute('aria-required');
    expect(screen.getByRole('group', { name: /payment option/i })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Submit application' }));

    expect(await screen.findByText('Enter your full name.')).toBeInTheDocument();
    expect(screen.getByText('Enter a valid email address.')).toBeInTheDocument();
    expect(screen.getByText('Enter a valid phone number, with country code if needed.')).toBeInTheDocument();
    expect(screen.getByText('Choose a course.')).toBeInTheDocument();
    expect(name).toHaveAttribute('aria-invalid', 'true');
    expect(name).toHaveAttribute('aria-describedby', 'admission-name-error');
    expect(submitAdmission).not.toHaveBeenCalled();
  });

  it('preselects an exact course supplied by the enrolment query string', async () => {
    renderPage('/admission?course=React%20%26%20Node');

    await waitFor(() => {
      expect(screen.getByLabelText(/^course/i)).toHaveValue('React & Node');
    });
  });

  it('shows the course error, disables selection, and calls the hook retry', async () => {
    const user = userEvent.setup();
    useCourses.mockReturnValue({
      courses: [],
      status: 'error',
      error: new Error('Catalogue request failed'),
      retry,
    });

    renderPage();

    expect(screen.getByRole('alert')).toHaveTextContent('Courses could not be loaded');
    expect(screen.getByRole('alert')).toHaveTextContent('Catalogue request failed');
    expect(screen.getByLabelText(/^course/i)).toBeDisabled();

    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(retry).toHaveBeenCalledOnce();
  });
});

describe('AdmissionPage submission', () => {
  it('posts the exact fields and timestamp once without writing student PII to localStorage', async () => {
    const user = userEvent.setup();
    const timestamp = '2026-07-15T07:30:00.000Z';
    vi.spyOn(Date.prototype, 'toISOString').mockReturnValue(timestamp);
    const storageWrite = vi.spyOn(Storage.prototype, 'setItem');
    submitAdmission.mockResolvedValue({ message: 'Received' });
    renderPage();

    await completeValidForm(user, {
      name: '  Ada Lovelace  ',
      email: '  ada@example.com  ',
      phone: '  +91 98765 43210  ',
      message: '  Please share the next batch date.  ',
    });
    expect(screen.queryByRole('radio', { name: 'Scholarship' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('radio', { name: /2 monthly installments/i }));
    await user.click(screen.getByRole('button', { name: 'Submit application' }));

    await waitFor(() => expect(submitAdmission).toHaveBeenCalledOnce());
    expect(submitAdmission).toHaveBeenCalledWith({
      name: 'Ada Lovelace',
      email: 'ada@example.com',
      phone: '+91 98765 43210',
      course: 'Java Full Stack',
      payment: 'Installments (2 Months)',
      message: 'Please share the next batch date.',
      timestamp,
    });
    expect(await screen.findByText(/application submitted successfully/i)).toBeInTheDocument();
    expect(storageWrite).not.toHaveBeenCalled();
    expect(window.localStorage).toHaveLength(0);
  });

  it('prevents a second submission while the first request is still pending', async () => {
    const user = userEvent.setup();
    let resolveRequest;
    submitAdmission.mockReturnValue(new Promise((resolve) => {
      resolveRequest = resolve;
    }));
    renderPage();
    await completeValidForm(user);

    const submitButton = screen.getByRole('button', { name: 'Submit application' });
    const form = submitButton.closest('form');
    fireEvent.submit(form);
    fireEvent.submit(form);

    expect(submitAdmission).toHaveBeenCalledOnce();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Submitting application…' })).toBeDisabled());
    expect(screen.getByRole('button', { name: 'Clear form' })).toBeDisabled();

    await act(async () => {
      resolveRequest({ message: 'Received' });
    });
    expect(await screen.findByText(/application submitted successfully/i)).toBeInTheDocument();
  });

  it('shows the backend failure and never reports a false success', async () => {
    const user = userEvent.setup();
    submitAdmission.mockRejectedValue(new Error('Admissions are temporarily closed'));
    renderPage();
    await completeValidForm(user);

    await user.click(screen.getByRole('button', { name: 'Submit application' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Admissions are temporarily closed');
    expect(screen.queryByText(/application submitted successfully/i)).not.toBeInTheDocument();
    expect(screen.getByLabelText(/full name/i)).toHaveValue('Ada Lovelace');
  });
});

it('reviews a changed offer without resubmitting the application',async()=>{
  const user = userEvent.setup();
  useCourses.mockReturnValue({status:'success', retry, courses:[{
    name:'Java Full Stack',offerActive:true, offer:{type:'PERCENT',units:2000,endsAt:4102444800000},
    regular:{monthlyPlan:{feePaise:1000000}},
    monthlyPlan:{feePaise:800000,paymentsPaise:[400000,400000]},
    oneTimePlan:{feePaise:800000,discountPaise:40000,paymentsPaise:[760000]}
  }]});
  submitAdmission.mockRejectedValue(Object.assign(new Error('Please review the new price.'),{status:409}));
  renderPage();
  await completeValidForm(user);
  expect(screen.getByText('20% off')).toBeVisible();
  expect(screen.getByRole('radio',{name:/5% off.*₹7,600/})).toBeChecked();
  await user.click(screen.getByRole('button',{name:'Submit application'}));
  expect(await screen.findByText('Please review the new price.')).toBeVisible();
  expect(submitAdmission.mock.calls[0][0].quotedFeePaise).toBe(800000);
  expect(submitAdmission).toHaveBeenCalledOnce();
  expect(retry).toHaveBeenCalledOnce();
});
