import { afterEach, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import CourseOffer from './CourseOffer';
import CourseCard from '../CourseCard';
import { MemoryRouter } from 'react-router-dom';
import usePricedCourses from '../../hooks/usePricedCourses';
import { normalizeCourse } from '../../utils/display';

const regular = { monthlyPlan:{feePaise:1000000} };
const course = {id:'demo',name:'Java',price:'₹10,000',regular};
afterEach(()=>{ vi.useRealTimers(); vi.unstubAllGlobals(); });

it.each([['AMOUNT','1500',150000],['PERCENT','12.5',1250]])('saves a timed %s offer with the admin session',async(type,value,units)=>{
  const refresh = vi.fn();
  const fetcher = vi.fn(async()=>Response.json({message:'Saved'}));
  vi.stubGlobal('fetch',fetcher);
  render(<CourseOffer course={course} token="admin" refresh={refresh}/>);
  fireEvent.click(screen.getByText('Create offer'));
  const change = (label,value)=>fireEvent.change(screen.getByLabelText(label),{target:{value}});
  change('Discount type',type);
  change(/^Discount \(/,value);
  change('Ends','2099-03-01T20:00');
  fireEvent.click(screen.getByText('Save offer'));
  await waitFor(()=>expect(refresh).toHaveBeenCalledOnce());
  const [url,options]=fetcher.mock.calls[0];
  expect(url).toMatch(/admin\/courses\/demo\/offer$/);
  expect(options.method).toBe('PUT');
  expect(options.headers.Authorization).toBe('Bearer admin');
  expect(JSON.parse(options.body)).toEqual({type,units,startsAt:0,endsAt:Date.parse('2099-03-01T20:00')});
});

it('switches the card automatically at start and expiry and retains the original price',()=>{
  vi.useFakeTimers();
  const now = Date.now();
  const courses=[{...course,offer:{type:'PERCENT',units:2000,startsAt:now+1000,endsAt:now+3000},
    promotional:{monthlyPlan:{feePaise:800000}}}];
  function TestCard() {
    const [item] = usePricedCourses(courses);
    return <CourseCard course={normalizeCourse(item)} index={0}/>;
  }
  render(<MemoryRouter><TestCard/></MemoryRouter>);
  expect(screen.queryByText('20% off')).toBeNull();
  act(()=>vi.advanceTimersByTime(1000));
  expect(screen.getByText('₹10,000').tagName).toBe('DEL');
  expect(screen.getByText('₹8,000')).toBeVisible();
  expect(screen.getByText('20% off')).toBeVisible();
  act(()=>vi.advanceTimersByTime(2000));
  expect(screen.queryByText('₹8,000')).toBeNull();
  expect(screen.getByText('₹10,000').tagName).not.toBe('DEL');
});

it('uses the displayed revision for removal and surfaces a stale edit instead of overwriting', async()=>{
  const refresh = vi.fn();
  const fetcher = vi.fn(async()=>Response.json({message:'Course pricing changed. Refresh before editing the offer.'},{status:409}));
  vi.stubGlobal('fetch',fetcher);
  vi.spyOn(window,'confirm').mockReturnValue(true);
  const active = {...course,pricingRevision:'current',offerStatus:'Active',
    offer:{type:'AMOUNT',units:10000,startsAt:1700000000000,endsAt:4102444800000}};
  render(<CourseOffer course={active} token="admin" refresh={refresh}/>);
  fireEvent.click(screen.getByText('Manage offer'));
  fireEvent.click(screen.getByText('Remove offer'));
  expect(await screen.findByRole('alert')).toHaveTextContent('Course pricing changed');
  const [url,options]=fetcher.mock.calls[0];
  expect(url).toMatch(/offer\?revision=current$/);
  expect(options.method).toBe('DELETE');
  expect(refresh).not.toHaveBeenCalled();
});
