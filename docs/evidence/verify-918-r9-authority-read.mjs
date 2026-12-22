// Read-only application-authority observation through an ordinary seeded BFF session.
// No grant attempt, MFA enrollment, provider call, credential output or business write.
import { readFileSync } from 'node:fs';
import https from 'node:https';
import { webSessionClient } from '../../deploy/selfhost/seed/web-session-client.mjs';

const origin = 'https://bp-staging-b.localhost:19443';
const ca = readFileSync('deploy/selfhost/staging/certs/ca.pem');
const credentials = new Map();
for (const line of readFileSync('/Users/milton/Projects/BrightPath-runtime/staging-b/seed-credentials.local.env', 'utf8').split('\n')) {
  if (line.startsWith('#') || !line.includes('=')) continue;
  const at = line.indexOf('=');
  credentials.set(line.slice(0, at).trim(), line.slice(at + 1).trim());
}
const email = credentials.get('SYNTH_ADMIN_EMAIL');
const password = credentials.get('SYNTH_ADMIN_PASSWORD');
if (!email || !password) throw new Error('Seeded ADMIN credentials unavailable');
const sameOrigin = { Origin: origin, 'Sec-Fetch-Site': 'same-origin', 'Sec-Fetch-Mode': 'cors', 'Sec-Fetch-Dest': 'empty' };
const url = new URL(origin);
function request(method, path, { headers = {}, body } = {}) {
  return new Promise((resolve, reject) => {
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const req = https.request({
      hostname: url.hostname, port: url.port, servername: url.hostname,
      ca, rejectUnauthorized: true, method, path, timeout: 20000,
      lookup: (_host, options, callback) => options?.all
        ? callback(null, [{ address: '127.0.0.1', family: 4 }]) : callback(null, '127.0.0.1', 4),
      headers: { Accept: 'application/json', ...(payload === undefined ? {} : { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(payload) }), ...headers },
    }, (res) => {
      const chunks = [];
      res.on('data', (chunk) => chunks.push(chunk));
      res.on('end', () => {
        let json;
        try { json = JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { json = null; }
        resolve({ status: res.statusCode, headers: res.headers, json });
      });
    });
    req.on('error', () => reject(new Error('Staging HTTPS request failed')));
    req.on('timeout', () => req.destroy(new Error('Staging HTTPS timeout')));
    if (payload !== undefined) req.write(payload);
    req.end();
  });
}
const login = await request('POST', '/api/v1/auth/web-session/login', { headers: sameOrigin, body: { email, password } });
console.log(`BFF_ADMIN_LOGIN status=${login.status} code=${login.json?.error?.code ?? login.json?.code ?? 'none'}`);
if (login.status !== 200) process.exitCode = 1;
else {
  const cookie = (login.headers['set-cookie'] ?? []).find((line) => line.startsWith('__Host-bp_session='))?.split(';')[0];
  if (!cookie) throw new Error('BFF login supplied no session cookie');
  const session = webSessionClient(request, sameOrigin, { cookie, csrf: login.json?.data?.csrfToken });
  try {
    // Catalogue-listed self check: controller ignores the UUID and reads req.user.sub.
    const path = '/api/v1/platform/check-admin/00000000-0000-4000-8000-000000000000';
    const observed = await session.request('GET', path);
    console.log(`BFF_ADMIN_SELF_AUTHORITY status=${observed.status} body=${JSON.stringify(observed.json)}`);
    if (observed.status !== 200) process.exitCode = 1;
    console.log('AUTHORITY_LIMIT no refused mutation executed; no before/after preservation proof');
  } finally {
    const logout = await session.request('POST', '/api/v1/auth/web-session/logout');
    console.log(`BFF_ADMIN_LOGOUT status=${logout.status}`);
    if (logout.status !== 204) process.exitCode = 1;
  }
}
