// Internal-only public-provider guard. Caddy is the only ingress and overwrites the source.
import { createServer } from 'node:http';
import { isIP } from 'node:net';
import { setTimeout as delay } from 'node:timers/promises';
import { openBudget } from './budget.mjs';

const budget = openBudget(process.env.PROVIDER_BUDGET_DB || '/state/budgets.sqlite');
const upstream = new URL(process.env.PROVIDER_UPSTREAM || 'http://api-gw:8000');
if (upstream.origin !== 'http://api-gw:8000') throw new Error('fixed internal provider transport required');
const recoveryAnswer = '{"message":"If the account exists, recovery instructions will be sent."}';
let inFlight = 0;
function send(response, status, body) {
  response.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
  response.end(body);
}
async function bodyOf(request) {
  const parts = [];
  let bytes = 0;
  for await (const chunk of request) {
    bytes += chunk.length;
    if (bytes > 8192) throw new Error('body too large');
    parts.push(chunk);
  }
  const body = JSON.parse(Buffer.concat(parts).toString('utf8') || '{}');
  if (!body || Array.isArray(body) || typeof body !== 'object') throw new Error('object required');
  return body;
}
function identifier(body) {
  if (typeof body.email !== 'string' || body.email.length > 320) return null;
  const email = body.email.normalize('NFKC').trim().toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : null;
}
async function forward(request, path, body) {
  const headers = { 'Content-Type': 'application/json', 'X-BP-Client-IP': request.headers['x-bp-client-ip'] };
  for (const name of ['authorization', 'apikey']) {
    if (request.headers[name]) headers[name] = request.headers[name];
  }
  return fetch(new URL(path, upstream), {
    method: request.method, headers, redirect: 'manual', signal: AbortSignal.timeout(5000),
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
}
async function handle(request, response) {
  if (request.url === '/health' && request.method === 'GET') return send(response, 200, '{}');
  const source = request.headers['x-bp-client-ip'];
  if (typeof source !== 'string' || !isIP(source)) return send(response, 403, '{}');
  const url = new URL(request.url, 'http://guard');
  const path = url.pathname;
  const recovering = request.method === 'POST' && path === '/auth/v1/recover';
  const ack = delay(250);
  let body;
  if (request.method === 'POST') body = await bodyOf(request);
  if (recovering) {
    const email = identifier(body);
    const challenge = body.code_challenge;
    const validPkce = challenge == null || (typeof challenge === 'string' &&
      /^[A-Za-z0-9_-]{43}$/.test(challenge) && body.code_challenge_method === 's256');
    // Admission is independent of account existence and upstream status/timing.
    const admitted = budget.admit([
      ['recover-source', source, 10, 900], ['recover-global', 'all', 60, 900],
      ['recover-identity', email || 'invalid', 2, 900],
    ]);
    if (email && validPkce && admitted && inFlight < 32) {
      inFlight++;
      // The public acknowledgement never waits for the provider or reflects its headers.
      const recovery = { email, ...(challenge == null ? {} : {
        code_challenge: challenge, code_challenge_method: 's256',
      }) };
      void forward(request, '/auth/v1/recover', recovery)
        .then((result) => result.body?.cancel()).catch(() => {})
        .finally(() => { inFlight--; });
    }
    await ack;
    return send(response, 200, recoveryAnswer);
  }
  const scopes = [['source', source, 60, 60], ['global', 'all', 300, 60]];
  if (request.method === 'POST' && path === '/auth/v1/token') {
    const grants = url.searchParams.getAll('grant_type');
    if (grants.length !== 1 || !['password', 'refresh_token'].includes(grants[0])) return send(response, 404, '{}');
    if (grants[0] === 'password') {
      const email = identifier(body);
      if (!email || typeof body.password !== 'string') return send(response, 400, '{}');
      body = { email, password: body.password };
      // Reserve BEFORE the provider call, including concurrent attempts and successful guesses.
      scopes.push(['password-identity', email, 5, 900]);
    } else {
      if (typeof body.refresh_token !== 'string') return send(response, 400, '{}');
      body = { refresh_token: body.refresh_token };
      scopes.push(['refresh-source', source, 10, 300]);
    }
  } else if (!(request.method === 'POST' && path === '/auth/v1/logout')) {
    return send(response, 404, '{}');
  }
  if (!budget.admit(scopes) || inFlight >= 32) return send(response, 429, '{"code":"over_request_rate_limit"}');
  inFlight++;
  try {
    const result = await forward(request, `${path}${url.search}`, body);
    const chunks = [];
    let bytes = 0;
    for await (const chunk of result.body || []) {
      bytes += chunk.length;
      if (bytes > 65536) throw new Error('provider response too large');
      chunks.push(chunk);
    }
    // No provider CORS, cookies, redirect or diagnostic headers escape this boundary.
    send(response, result.status, Buffer.concat(chunks));
  } finally { inFlight--; }
}
const server = createServer((request, response) => {
  void handle(request, response).catch(() => {
    if (!response.headersSent) send(response, 503, '{}');
    else response.end();
  });
});
server.requestTimeout = 10000;
server.headersTimeout = 5000;
server.maxHeadersCount = 32;
server.listen(8081, '0.0.0.0');
