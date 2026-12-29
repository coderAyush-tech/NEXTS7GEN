// One bounded warm-up per tab. No periodic traffic while the site is idle.
const FRESH_MS = 10 * 60_000;
const WAKE_MS = 120_000;
const listeners = new Set();
let endpoint;
let flight;
let lastReady = 0;
let state = { phase: 'idle' };

export function subscribeConnection(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export const connectionState = () => state;
function publish(phase, attempt = 0, started = Date.now()) {
  state = { phase, attempt, started };
  listeners.forEach(fn => fn());
}

export function noteResponse() {
  lastReady = Date.now();
  if (!flight && state.phase !== 'ready') publish('ready');
}

function pause(ms, signal) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(signal.reason);
    const aborted = () => {
      clearTimeout(timer);
      reject(signal.reason);
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', aborted);
      resolve();
    }, ms);
    signal?.addEventListener('abort', aborted, {once:true});
  });
}

async function probe(remaining) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), Math.min(10_000, remaining));
  try {
    const response = await fetch(endpoint, {signal:controller.signal, cache:'no-store'});
    if (response.ok && (await response.json())?.ready === true) return 'ready';
    if ([400,401,403,404,405].includes(response.status)) return 'failed';
  } catch {
    // Render may serve HTML or omit CORS headers during startup.
  } finally {
    clearTimeout(timer);
  }
  return 'waiting';
}

async function warm(started) {
  const remaining = () => started + WAKE_MS - Date.now();
  for (let attempt = 1; remaining() > 0; attempt++) {
    publish(navigator.onLine === false ? 'offline' : 'waiting', attempt, started);
    const outcome = navigator.onLine === false ? 'waiting' : await probe(remaining());
    if (outcome === 'ready') {
      lastReady = Date.now();
      publish('ready',attempt,started);
      return true;
    }
    if (outcome === 'failed') break;
    const delay = Math.min(8000, 1000 * 2 ** Math.min(3, attempt-1));
    await pause(Math.min(delay, Math.max(0,remaining())));
  }
  publish('failed',0,started);
  return false;
}

export function wake(force = false) {
  if (!endpoint) return Promise.resolve(true);
  if (flight) return flight;
  if (!force && navigator.onLine !== false && lastReady && Date.now()-lastReady < FRESH_MS) return Promise.resolve(true);
  lastReady = 0;
  flight = warm(Date.now()).finally(() => { flight = null; });
  return flight;
}

export function startConnection(base) {
  if (endpoint || !base) return;
  endpoint = base + '/ready';
  const resume = () => { if (!document.hidden) wake(); };
  document.addEventListener('visibilitychange', resume);
  window.addEventListener('online', () => wake(true));
  resume();
}

// Cancelling a page request must not cancel another caller's warm-up.
export async function waitForServer(signal, retryNumber = 0) {
  if (!endpoint) return true;
  if (signal?.aborted) throw signal.reason;
  if (retryNumber) await pause(750 * retryNumber,signal);
  if (signal?.aborted) throw signal.reason;
  const pending = wake(retryNumber > 0);
  if (!signal) return pending;
  let cancel;
  try {
    return await Promise.race([pending,new Promise((_,reject) => {
      cancel = () => reject(signal.reason);
      signal.addEventListener('abort',cancel,{once:true});
    })]);
  } finally {
    signal.removeEventListener('abort',cancel);
  }
}

export const connectionEnabled = () => Boolean(endpoint);
