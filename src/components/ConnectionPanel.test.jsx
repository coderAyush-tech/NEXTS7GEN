import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { startConnection } from '../services/connection';
import ConnectionPanel from './ConnectionPanel';

afterEach(()=>{
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

it('skips fast loads, shows slow starts, then clears the confirmation',async()=>{
  vi.useFakeTimers();
  vi.stubGlobal('fetch',vi.fn()
    .mockResolvedValueOnce(new Response('',{status:503}))
    .mockResolvedValueOnce(new Response('',{status:503}))
    .mockResolvedValueOnce(Response.json({ready:true})));
  startConnection('/api');
  render(<ConnectionPanel/>);
  const advance = ms=>act(async()=>{await vi.advanceTimersByTimeAsync(ms);});
  await advance(1000);
  expect(screen.queryByRole('status')).toBeNull();
  await advance(900);
  expect(screen.getByText('Connecting to Next7Gen')).toBeVisible();
  await advance(1200);
  expect(screen.getByText('You’re connected')).toBeVisible();
  await advance(1500);
  expect(screen.queryByRole('status')).toBeNull();
  vi.spyOn(navigator,'onLine','get').mockReturnValue(false);
  fireEvent(window,new Event('online'));
  await advance(5);
  expect(screen.getByText('You’re offline')).toBeVisible();
  fireEvent.click(screen.getByRole('button',{name:'Dismiss connection status'}));
  expect(screen.queryByRole('status')).toBeNull();
});
