import { afterEach, expect, it, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import Dashboard from './Dashboard';
import { readPdf } from './files';

afterEach(()=>vi.unstubAllGlobals());

const students = [{id:'S1',name:'Aarav Sharma',batch:'Evening'},{id:'S2',name:'Neha Verma',batch:'Morning'}];
const change = (label,value)=>fireEvent.change(screen.getByLabelText(label),{target:{value}});
const click = name=>fireEvent.click(screen.getByRole('button',{name}));
async function setup(type,items=[]) {
  const writes = [];
  const fetch = vi.fn(async(url,opts)=>{
    if (opts.method==='GET') return Response.json({students:type==='teacher'?students:[],batches:['Evening','Morning'],items});
    writes.push({url,headers:opts.headers,method:opts.method,body:JSON.parse(opts.body)});
    return Response.json({id:'demo'});
  });
  vi.stubGlobal('fetch',fetch);
  vi.stubGlobal('scrollTo',vi.fn());
  render(<Dashboard type={type} token="token" profile={{fullName:'Test User',studentId:'S1',teacherId:'T1'}} logout={vi.fn()}/>);
  await screen.findByText('No upcoming class');
  return writes;
}

it('opens the student menu and posts leave for the assigned batch',async()=>{
  const writes = await setup('student');
  click('Account menu');
  expect(screen.getByText('Download ID card')).toBeVisible();
  click('Apply for leave');
  change('From','2030-01-01');
  change('Through','2030-01-02');
  change('Reason','Travel');
  click('Apply for leave');
  await waitFor(()=>expect(writes).toHaveLength(1));
  expect(writes[0].body).toEqual({kind:'leave',date:'2030-01-01',end:'2030-01-02',title:'Travel',batch:'Evening'});
  expect(writes[0].headers.Authorization).toBe('Bearer token');
});

it('keeps a private result scoped to the selected student',async()=>{
  const writes = await setup('teacher');
  click(/Neha Verma/);
  change('Document type','result');
  expect(screen.queryByText(/Entire batch/)).toBeNull();
  change('Title or message','Final');
  const file = new File(['%PDF-1.4'],'report.pdf',{type:'application/pdf'});
  fireEvent.change(screen.getByLabelText(/Choose PDF/),{target:{files:[file]}});
  fireEvent.submit(screen.getByText('Upload & send').closest('form'));
  await waitFor(()=>expect(writes).toHaveLength(1));
  expect(writes[0].body).toEqual({kind:'result',batch:'Morning',student:'S2',title:'Final',pdf:'JVBERi0xLjQ='});
});

it('decides pending leave by id',async()=>{
  const writes = await setup('teacher',[{kind:'leave',student:'S1',_id:'request',status:'Pending',title:'Travel'}]);
  click('Approve');
  await waitFor(()=>expect(writes).toHaveLength(1));
  expect(writes[0].method).toBe('PUT');
  expect(writes[0].url).toMatch(/classroom\/request$/);
  expect(writes[0].body.title).toBe('Approved');
});

it('schedules a meeting with timezone conversion for the chosen batch',async()=>{
  const writes = await setup('teacher');
  change('Class topic','React');
  change('Class batch','Morning');
  change(/Starts/,'2099-01-01T09:00');
  change(/Ends/,'2099-01-01T10:00');
  change('Meeting link','https://meet.google.com/test');
  click('+ Schedule class');
  await waitFor(()=>expect(writes).toHaveLength(1));
  expect(writes[0].body).toMatchObject({batch:'Morning',kind:'meeting',date:new Date('2099-01-01T09:00').toISOString()});
});

it('rejects oversize and renamed files', async()=>{
  await expect(readPdf({size:3145729})).rejects.toThrow(/3 MB/);
  await expect(readPdf(new File(['fake'],'test.pdf'))).rejects.toThrow(/valid PDF/);
});

it('submits a PDF against the right assignment and shows the returned grade',async()=>{
  const items=[{kind:'assignment',_id:'task-1',title:'Java',batch:'Evening',date:'2030-01-02'}];
  const writes = await setup('student',items);
  const file = new File(['%PDF-1.4'],'answer.pdf',{type:'application/pdf'});
  fireEvent.change(screen.getByLabelText(/Choose PDF/),{target:{files:[file]}});
  items.push({kind:'submission',parent:'task-1',_id:'response',student:'S1',grade:'8/10'});
  fireEvent.submit(screen.getByText('Submit PDF').closest('form'));
  await screen.findByText(/Feedback · 8/);
  expect(writes[0].body).toMatchObject({kind:'submission',parent:'task-1',batch:'Evening',pdf:'JVBERi0xLjQ='});
});

it('marks attendance only for the chosen student',async()=>{
  const writes = await setup('teacher');
  click('Attendance');
  click(/Neha Verma/);
  change('Class date','2030-01-01');
  change('Attendance status','Absent');
  click('Save attendance');
  await waitFor(()=>expect(writes).toHaveLength(1));
  expect(writes[0].body).toMatchObject({student:'S2',batch:'Morning',kind:'attendance',title:'Absent'});
});
