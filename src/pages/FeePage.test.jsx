import { afterEach, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import FeePage from './FeePage';
import PaymentAdmin from '../components/admin/PaymentAdmin';

const id = 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee';
const row = {step:0,amount:5001,utr:'012345678901',status:'Pending',_id:'sample',student:'Test'};
afterEach(()=>vi.unstubAllGlobals());

it('submits the exact reference with its leading zero and removes QR when pending',async()=>{
  const fetch = vi.fn()
    .mockResolvedValueOnce(Response.json({step:0,rows:[{amount:5001,step:0,status:'Due'}],qr:'demo',vpa:'demo@bank'}))
    .mockResolvedValueOnce(Response.json({success:true}))
    .mockResolvedValueOnce(Response.json({step:-1,rows:[row]}));
  vi.stubGlobal('fetch',fetch);
  render(<MemoryRouter initialEntries={['/fees/'+id]}><Routes><Route path="/fees/:paymentKey" element={<FeePage/>}/></Routes></MemoryRouter>);
  expect(await screen.findByAltText('UPI payment QR')).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText(/12-digit UTR/),{target:{value:row.utr}});
  fireEvent.click(screen.getByText('Submit UTR'));
  expect(await screen.findByText(/Pending bank verification/)).toBeInTheDocument();
  expect(screen.queryByAltText('UPI payment QR')).toBeNull();
  expect(screen.queryByText('Download receipt')).toBeNull();
  expect(fetch.mock.calls[1][1].headers.Authorization).toBe('Bearer '+id);
  expect(JSON.parse(fetch.mock.calls[1][1].body)).toEqual({step:0,utr:row.utr,vpa:'demo@bank'});
});

it('requires a matching bank reference before confirming an approval',async()=>{
  const fetch = vi.fn().mockResolvedValueOnce(Response.json([row]))
    .mockResolvedValueOnce(Response.json({success:true})).mockResolvedValueOnce(Response.json([]));
  vi.stubGlobal('fetch',fetch);
  vi.stubGlobal('confirm',()=>true);
  render(<PaymentAdmin token="master"/>);
  fireEvent.click(screen.getByText(/Review UTRs/));
  fireEvent.change(await screen.findByLabelText('Review action'),{target:{value:'approve'}});
  fireEvent.click(screen.getByText('Save decision'));
  expect(await screen.findByRole('alert')).toHaveTextContent('must match');
  expect(fetch).toHaveBeenCalledTimes(1);
  fireEvent.change(screen.getByLabelText('Bank UTR'),{target:{value:row.utr}});
  fireEvent.click(screen.getByText('Save decision'));
  await waitFor(()=>expect(fetch).toHaveBeenCalledTimes(3));
  expect(fetch.mock.calls[1][1].method).toBe('PUT');
});
