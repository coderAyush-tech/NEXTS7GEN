import { afterEach, beforeEach, expect, it, vi } from 'vitest';

let api, connection, fetcher;
const healthy = () => Response.json({ready:true});
const fail = () => new Response('Starting',{status:503});
const tick = ms => vi.advanceTimersByTimeAsync(ms);
const start = () => connection.startConnection('/api');

beforeEach(async()=>{
  vi.useFakeTimers();
  vi.resetModules();
  fetcher = vi.fn();
  vi.stubGlobal('fetch',fetcher);
  api = await import('./api');
  connection = await import('./connection');
});

afterEach(()=>{
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it('shares one startup sequence across reads and admission, tolerating proxy HTML and 503',async()=>{
  fetcher.mockResolvedValueOnce(new Response('<html>Loading</html>'))
    .mockResolvedValueOnce(fail()).mockResolvedValueOnce(healthy())
    .mockImplementation(async url=>Response.json(url.endsWith('courses')?[]:{success:true}));
  start();
  const read = api.fetchCourses();
  const write = api.submitAdmission({name:'Demo'});
  await tick(2999);
  expect(fetcher.mock.calls.map(([url])=>url)).toEqual(['/api/ready','/api/ready']);
  await tick(1);
  await Promise.all([read,write]);
  expect(fetcher.mock.calls.filter(([,opts])=>opts.method==='POST')).toHaveLength(1);
  expect(fetcher).toHaveBeenCalledTimes(5);
  await tick(16*60_000);
  expect(fetcher).toHaveBeenCalledTimes(5);
  fetcher.mockResolvedValueOnce(healthy());
  await api.fetchCourses();
  expect(fetcher.mock.calls[5][0]).toBe('/api/ready');
});

it('retries transient reads and preserves the original auth error',async()=>{
  fetcher.mockResolvedValueOnce(healthy()).mockResolvedValueOnce(fail())
    .mockResolvedValueOnce(healthy()).mockResolvedValueOnce(Response.json([]))
    .mockResolvedValueOnce(Response.json({}, {status:401}));
  start();
  const read = api.fetchCourses();
  await tick(750);
  await expect(read).resolves.toEqual([]);
  await expect(api.fetchCourses()).rejects.toMatchObject({status:401});
  expect(fetcher).toHaveBeenCalledTimes(5);
});

it.each(['POST','PUT','DELETE'])('never replays %s on a lost response',async method=>{
  fetcher.mockResolvedValueOnce(healthy()).mockRejectedValueOnce(new TypeError('offline'));
  start();
  await expect(api.classroom('session',method,{title:'test'})).rejects.toMatchObject({code:'NETWORK_ERROR'});
  expect(fetcher).toHaveBeenCalledTimes(2);
});

it('does not dispatch a cancelled write or abort the shared probe',async()=>{
  fetcher.mockResolvedValueOnce(fail()).mockResolvedValueOnce(healthy()).mockResolvedValueOnce(Response.json([]));
  start();
  const controller = new AbortController();
  const write = api.submitAdmission({}, {signal:controller.signal});
  const read = api.fetchCourses();
  controller.abort();
  await expect(write).rejects.toMatchObject({code:'ABORTED'});
  await tick(1000);
  await read;
  expect(fetcher.mock.calls.some(([,opts])=>opts.method==='POST')).toBe(false);
});

it('limits the startup window and leaves a failed write unsent',async()=>{
  fetcher.mockImplementation(async()=>fail());
  start();
  const check = expect(api.submitAdmission({})).rejects.toMatchObject({code:'NOT_READY'});
  await tick(120001);
  await check;
  expect(connection.connectionState().phase).toBe('failed');
  expect(fetcher.mock.calls.every(([url])=>url==='/api/ready')).toBe(true);
  expect(fetcher.mock.calls.length).toBeLessThan(22);
  fetcher.mockResolvedValueOnce(healthy());
  await connection.wake(true);
  expect(connection.connectionState().phase).toBe('ready');
});

it('recovers from a hung startup request after its per-probe timeout',async()=>{
  fetcher.mockImplementationOnce((url,{signal})=>new Promise((_,reject)=>{
    signal.addEventListener('abort',()=>reject(signal.reason));
  })).mockResolvedValueOnce(healthy());
  start();
  await tick(11001);
  expect(connection.connectionState().phase).toBe('ready');
});

it('limits reads to three attempts even if the API remains unavailable',async()=>{
  fetcher.mockImplementation(async url=>url.endsWith('ready') ? healthy() : fail());
  start();
  const check = expect(api.fetchCourses()).rejects.toMatchObject({status:503});
  await tick(3000);
  await check;
  expect(fetcher.mock.calls.filter(([url])=>url.endsWith('courses'))).toHaveLength(3);
});
