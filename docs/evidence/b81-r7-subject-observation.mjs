// Authorized local BFF login and self-authority observation only. No grant attempt.
// Seed credentials and session/CSRF values are read in-process and never printed.
import { readFileSync } from 'node:fs';
import https from 'node:https';

const origin = new URL('https://bp-staging-b.localhost:19443');
const ca = readFileSync(new URL('../../deploy/selfhost/staging/certs/ca.pem', import.meta.url));
const grantee = '5e1f000d-0000-4000-8000-00000000000b';
const catalogue = JSON.parse(readFileSync(new URL('../../backend/operation-catalogue.json', import.meta.url), 'utf8'));
const rows = Array.isArray(catalogue) ? catalogue : Object.values(catalogue).find(
  value => Array.isArray(value) && value.some(row => row.path === '/api/v1/me/capabilities'),
);
const route = rows?.find(row => row.method === 'GET' && row.path === '/api/v1/me/capabilities');
if (!route) throw new Error('catalogue authority-read binding missing');

function request(method, path, headers = {}, body) {
  return new Promise((resolve, reject) => {
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const req = https.request({ hostname: origin.hostname, port: origin.port,
      servername: origin.hostname, ca, rejectUnauthorized: true,
      lookup: (_host, options, callback) => options?.all
        ? callback(null, [{ address: '127.0.0.1', family: 4 }])
        : callback(null, '127.0.0.1', 4),
      method, path, timeout: 20000,
      headers: { Accept: 'application/json', Origin: origin.origin,
        'Sec-Fetch-Site': 'same-origin', 'Sec-Fetch-Mode': 'cors', 'Sec-Fetch-Dest': 'empty',
        ...(payload === undefined ? {} : { 'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(payload) }), ...headers },
    }, response => {
      const chunks = [];
      response.on('data', chunk => chunks.push(chunk));
      response.on('end', () => {
        try { resolve({ status: response.statusCode, headers: response.headers,
          json: JSON.parse(Buffer.concat(chunks).toString('utf8')) }); }
        catch { reject(new Error('BFF response was not JSON; body not logged')); }
      });
    });
    req.on('timeout', () => req.destroy(new Error('local BFF request timed out')));
    req.on('error', reject);
    req.end(payload);
  });
}

const values = new Map();
for (const line of readFileSync('/Users/milton/Projects/BrightPath-runtime/staging-b/seed-credentials.local.env', 'utf8').split('\n')) {
  if (line.startsWith('#') || !line.includes('=')) continue;
  const at = line.indexOf('=');
  values.set(line.slice(0, at).trim(), line.slice(at + 1).trim());
}
const email = values.get('SYNTH_ADMIN_EMAIL');
const password = values.get('SYNTH_ADMIN_PASSWORD');
if (!email || !password) throw new Error('seeded ADMIN login values missing; no values logged');
const login = await request('POST', '/api/v1/auth/web-session/login', {}, { email, password });
console.log(`B81_R7_BFF_LOGIN principal=seeded-admin status=${login.status}`);
if (login.status !== 200) throw new Error(`seeded-admin BFF login refused status=${login.status}; response withheld`);
const cookie = login.headers['set-cookie']?.find(line => line.startsWith('__Host-bp_session='))?.split(';')[0];
if (!cookie) throw new Error('BFF did not return its HttpOnly session');
// Login is deliberately pre-principal; only the protected status route identifies it.
const status = await request('GET', '/api/v1/auth/web-session/status', { Cookie: cookie });
const subject = status.json?.data?.principal?.userId;
console.log(`B81_R7_BFF_STATUS principal=seeded-admin status=${status.status}`);
if (status.status !== 200 || typeof subject !== 'string') throw new Error('protected status did not return its principal; response withheld');
const authority = await request('GET', `${route.path}?surface=portal&limit=100`, { Cookie: cookie });
console.log(`B81_R7_AUTHORITY_OBSERVATION subject=${subject} target=${grantee} subject_match=${subject === grantee} status=${authority.status}`);
console.log(`B81_R7_AUTHORITY_SELF_BODY ${JSON.stringify(authority.json)}`);
if (subject !== grantee) {
  console.log('B81_R7_EXACT_GRANTEE_PROOF NOT_PROVEN seeded-admin self-read cannot observe the dedicated tenant-less grantee; no grant attempt sent');
  process.exitCode = 1;
}
