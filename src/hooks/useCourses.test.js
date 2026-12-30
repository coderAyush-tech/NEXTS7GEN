import { act, renderHook } from '@testing-library/react';
import { expect, it, vi, afterEach } from 'vitest';
import useCourses from './useCourses';
import { fetchCourses } from '../services/api';

vi.mock('../services/api',()=>({fetchCourses:vi.fn()}));
afterEach(()=>vi.useRealTimers());
it('refreshes new offers without a reload and stops polling an idle catalogue', async()=>{
  vi.useFakeTimers();
  const price = {monthlyPlan:{feePaise:500000}};
  const discounted = {name:'Java',regular:price,offer:{startsAt:Date.now(),endsAt:Date.now()+180000},
    promotional:{monthlyPlan:{feePaise:400000}}};
  fetchCourses.mockResolvedValueOnce([{name:'Java',...price}]).mockResolvedValue([discounted]);
  const {result,unmount} = renderHook(()=>useCourses());
  const tick = ms=>act(async()=>{await vi.advanceTimersByTimeAsync(ms);});
  await tick(0);
  expect(result.current.courses[0].monthlyPlan.feePaise).toBe(500000);
  await tick(30000);
  expect(result.current.courses[0].monthlyPlan.feePaise).toBe(400000);
  await tick(90000);
  const count = fetchCourses.mock.calls.length;
  await tick(60000);
  expect(fetchCourses).toHaveBeenCalledTimes(count);
  expect(result.current.courses[0].monthlyPlan.feePaise).toBe(500000);
  unmount();
});
