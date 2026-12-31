import { createServer, request } from 'node:http';
import { randomBytes, randomUUID } from 'node:crypto';

export const MARKER = 'practice-evidence-only-never-ac-012';
export function refuse(condition, code = 'INVALID_REQUEST', status = 400) {
  if (!condition) throw Object.assign(new Error(code), { status });
}
export function localUrl(value) {
  let url;
  try { url = new URL(value); } catch { refuse(false, 'LOCAL_CALLBACK_REQUIRED'); }
  refuse(url.protocol === 'http:' && url.hostname === '127.0.0.1' &&
    !url.username && !url.password && !url.hash && url.port && url.port !== '8080',
  'LOCAL_CALLBACK_REQUIRED');
  return url.href;
}
export function postLocal(url, body, headers = {}) {
  return new Promise((resolve) => {
    const req = request(localUrl(url), { method: 'POST', agent: false,
      headers: { 'content-type': 'application/json', 'content-length': Buffer.byteLength(body), ...headers } },
    (res) => { res.resume(); res.on('end', () => resolve(res.statusCode)); });
    req.setTimeout(1000, () => req.destroy());
    req.on('error', () => resolve(0));
    req.end(body);
  });
}
function planOf(input) {
  refuse(input && typeof input === 'object' && !Array.isArray(input));
  refuse(Object.keys(input).every((k) => ['outcome', 'delayMs', 'duplicates', 'retryMs', 'reject'].includes(k)));
  const plan = { outcome: 'success', delayMs: 0, duplicates: 0, retryMs: [1000, 2000, 4000], reject: false, ...input };
  refuse(['success', 'fail'].includes(plan.outcome) && typeof plan.reject === 'boolean');
  refuse([plan.delayMs, plan.duplicates].every(Number.isSafeInteger) &&
    plan.delayMs >= 0 && plan.delayMs <= 86400000 && plan.duplicates >= 0 && plan.duplicates <= 5);
  refuse(Array.isArray(plan.retryMs) && plan.retryMs.length <= 5 &&
    plan.retryMs.every((n) => Number.isSafeInteger(n) && n >= 0 && n <= 86400000));
  return plan;
}
async function readBody(req) {
  let size = 0;
  const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    refuse(size <= 65536, 'BODY_TOO_LARGE', 413);
    chunks.push(chunk);
  }
  if (!size) return {};
  const raw = Buffer.concat(chunks).toString('utf8');
  const type = req.headers['content-type']?.split(';')[0];
  if (type === 'application/x-www-form-urlencoded') return Object.fromEntries(new URLSearchParams(raw));
  refuse(type === 'application/json', 'UNSUPPORTED_MEDIA_TYPE', 415);
  let parsed;
  try { parsed = JSON.parse(raw); } catch { refuse(false, 'INVALID_JSON'); }
  refuse(parsed && typeof parsed === 'object' && !Array.isArray(parsed), 'INVALID_JSON_OBJECT');
  return parsed;
}
export async function startSimulator({ marker, provider, factory, port = 0, callbackUrl = null, limit = 500 }) {
  refuse(marker === MARKER && !process.env.VERCEL && !process.env.AWS_LAMBDA_FUNCTION_NAME,
    'PRACTICE_ONLY', 403);
  refuse(Number.isInteger(port) && port >= 0 && port <= 65535 && port !== 8080);
  refuse(Number.isInteger(limit) && limit > 0 && limit <= 500);
  const state = {
    provider, limit, callbackUrl: callbackUrl === null ? null : localUrl(callbackUrl),
    now: Date.now(), records: new Map(), events: new Map(), captures: [], plans: [],
    auth: randomBytes(32).toString('hex'), signingSecret: randomBytes(32).toString('hex'),
    passkey: randomBytes(32).toString('hex'), basic: randomBytes(32).toString('hex'),
    id: (prefix) => `${prefix}_${randomUUID().replaceAll('-', '')}`,
    requireRoom() { refuse(this.records.size < limit && this.events.size < limit, 'CAPACITY_REACHED', 429); },
    nextPlan() { return this.plans.shift() ?? planOf({}); },
    queue(body, plan, target = this.callbackUrl, onAttempt = () => {}) {
      const id = this.id('delivery');
      const event = { id, body: JSON.stringify(body), target, due: this.now + plan.delayMs,
        remaining: 1 + plan.duplicates, attempts: 0, retryMs: plan.retryMs,
        failures: 0, delivered: false, exhausted: false, busy: false, onAttempt };
      this.events.set(id, event);
      return event;
    },
  };
  const adapter = factory(state);
  async function dispatch(ids) {
    refuse(Array.isArray(ids) && ids.length <= limit && new Set(ids).size === ids.length);
    const selected = ids.map((id) => state.events.get(id));
    refuse(selected.every(Boolean), 'EVENT_NOT_FOUND', 404);
    const results = [];
    for (const event of selected) {
      if (event.delivered || event.exhausted || event.busy || event.due > state.now) continue;
      event.busy = true;
      try {
        if (event.attempts === 0) event.onAttempt();
        const status = event.target ? await postLocal(event.target, event.body, adapter.headers?.(event) ?? {}) : 204;
        event.attempts += 1;
        const accepted = status >= 200 && status < 300;
        if (accepted) {
          if (!event.target) state.captures.push(JSON.parse(event.body));
          event.remaining -= 1;
          event.delivered = event.remaining === 0;
          event.failures = 0;
        } else {
          const delay = event.retryMs[event.failures++];
          if (delay === undefined) event.exhausted = true;
          else event.due = state.now + delay;
        }
        results.push({ id: event.id, status, attempts: event.attempts,
          delivered: event.delivered, exhausted: event.exhausted });
      } finally { event.busy = false; }
    }
    return results;
  }
  async function route(req, url, body) {
    if (url.pathname === '/__sim/session' && req.method === 'GET') {
      return { provider, auth: state.auth, signingSecret: state.signingSecret,
        passkey: state.passkey, basic: state.basic, now: state.now };
    }
    if (url.pathname.startsWith('/__sim/')) {
      refuse(req.headers.authorization === `Bearer ${state.auth}`, 'UNAUTHORIZED', 401);
      if (url.pathname === '/__sim/plan' && req.method === 'POST') {
        refuse(state.plans.length < limit, 'CAPACITY_REACHED', 429);
        state.plans.push(planOf(body)); return { queued: state.plans.length };
      }
      if (url.pathname === '/__sim/advance' && req.method === 'POST') {
        refuse(Number.isSafeInteger(body.ms) && body.ms >= 0 && body.ms <= 86400000);
        state.now += body.ms; return { now: state.now };
      }
      if (url.pathname === '/__sim/dispatch' && req.method === 'POST') return { results: await dispatch(body.ids) };
      if (url.pathname === '/__sim/events' && req.method === 'GET') return {
        events: [...state.events.values()].map(({ id, body: raw, due, attempts, delivered, exhausted }) =>
          ({ id, body: JSON.parse(raw), due, attempts, delivered, exhausted })),
      };
      if (url.pathname === '/__sim/captures' && req.method === 'GET') return { captures: state.captures };
      refuse(false, 'NOT_FOUND', 404);
    }
    return adapter.route(req, url, body);
  }
  const server = createServer(async (req, res) => {
    try {
      // No browser-facing transport: disallow Origin, DNS rebinding and non-loopback peers.
      refuse(req.socket.remoteAddress === '127.0.0.1' && !req.headers.origin &&
        /^127\.0\.0\.1:\d+$/.test(req.headers.host ?? ''), 'LOCAL_CLIENT_REQUIRED', 403);
      const url = new URL(req.url, 'http://127.0.0.1');
      const body = ['POST', 'PUT'].includes(req.method) ? await readBody(req) : {};
      const result = await route(req, url, body);
      res.writeHead(result?.httpStatus ?? 200, { 'content-type': 'application/json', 'cache-control': 'no-store' });
      res.end(JSON.stringify(result?.payload ?? result));
    } catch (error) {
      res.writeHead(error.status ?? 500, { 'content-type': 'application/json', 'cache-control': 'no-store' });
      res.end(JSON.stringify({ error: { code: error.status ? error.message : 'SIMULATOR_ERROR' } }));
    }
  });
  server.requestTimeout = 5000;
  server.headersTimeout = 5000;
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', resolve);
  });
  return { url: `http://127.0.0.1:${server.address().port}`, close: () => new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
    server.closeIdleConnections();
  }) };
}
