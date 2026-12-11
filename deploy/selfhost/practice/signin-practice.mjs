// PRACTICE STACK ONLY. Signs the synthetic principals in through the BFF while the practice stack still runs its
// seeding phase (NODE_ENV=development, docker-compose.staging.yml), and keeps each session for the production-mode
// run that follows. Production mode cannot sign anyone in today: the installed ADR-007 execution adapter models
// only BUSINESS_HTTP operations, so the pre-principal BFF login is refused there (the run records that refusal).
//
// Credentials come from the practice stack's own synthetic seed file (seed.sh + seed/e2e-principals.mjs) and stay
// in memory. Only account keys and statuses are printed. The sessions file (cookie + CSRF token per account) is
// written mode 600 outside any git tree and must be deleted with the stack.
//
//   node signin-practice.mjs --origin https://<practice host>:<port> --ca <ca.pem> \
//     --credentials <seed-credentials.local.env> --out <sessions.json> [--accounts ADMIN,TEACHER,PREPARER,STEPUP:ADMIN_GRANTED]
import { createHmac } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import https from 'node:https';
import { dirname, join, resolve } from 'node:path';
import { webSessionClient } from '../seed/web-session-client.mjs';

const COOKIE = '__Host-bp_session';

function args(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i += 2) out[argv[i].replace(/^--/, '')] = argv[i + 1];
  for (const k of ['origin', 'ca', 'credentials', 'out']) if (!out[k]) throw new Error(`--${k} is required`);
  return out;
}

function insideGitTree(path) {
  for (let dir = dirname(resolve(path)); ; dir = dirname(dir)) {
    if (existsSync(join(dir, '.git'))) return true;
    if (dirname(dir) === dir) return false;
  }
}

export function client(originText, ca) {
  const origin = new URL(originText);
  const sameOrigin = { Origin: originText, 'Sec-Fetch-Site': 'same-origin', 'Sec-Fetch-Mode': 'cors', 'Sec-Fetch-Dest': 'empty' };
  const request = (method, path, { headers = {}, body } = {}) =>
    new Promise((done, fail) => {
      const payload = body === undefined ? undefined : JSON.stringify(body);
      const req = https.request(
        {
          host: origin.hostname, port: origin.port, servername: origin.hostname, method, path, ca,
          rejectUnauthorized: true, timeout: 30_000,
          lookup: (_h, opts, cb) => (opts?.all ? cb(null, [{ address: '127.0.0.1', family: 4 }]) : cb(null, '127.0.0.1', 4)),
          headers: {
            Accept: 'application/json', ...sameOrigin,
            ...(payload === undefined ? {} : { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(payload) }),
            ...headers,
          },
        },
        (res) => {
          const chunks = [];
          res.on('data', (c) => chunks.push(c));
          res.on('end', () => {
            let json;
            try { json = JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { json = undefined; }
            done({ status: res.statusCode, headers: res.headers, json });
          });
        },
      );
      req.on('timeout', () => req.destroy(new Error('request timed out')));
      req.on('error', fail);
      if (payload !== undefined) req.write(payload);
      req.end();
    });
  return { request };
}

export const errorCode = (res) => res.json?.error?.code ?? res.json?.code ?? res.json?.data?.code ?? res.json?.message?.code;

function base32(text) {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  let bits = '';
  for (const ch of text.replace(/=+$/, '').toUpperCase()) bits += alphabet.indexOf(ch).toString(2).padStart(5, '0');
  const bytes = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) bytes.push(parseInt(bits.slice(i, i + 8), 2));
  return Buffer.from(bytes);
}
function totp(key) {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30_000)));
  const mac = createHmac('sha1', key).update(counter).digest();
  const at = mac[mac.length - 1] & 0x0f;
  return String((mac.readUInt32BE(at) & 0x7fffffff) % 1_000_000).padStart(6, '0');
}

async function main() {
  const a = args(process.argv.slice(2));
  if (insideGitTree(a.out)) throw new Error('refusing to write a sessions file inside a git tree');
  const { request } = client(a.origin, readFileSync(a.ca));
  const creds = new Map();
  for (const line of readFileSync(a.credentials, 'utf8').split('\n')) {
    const i = line.indexOf('=');
    if (i > 0 && !line.startsWith('#')) creds.set(line.slice(0, i), line.slice(i + 1));
  }
  // Merge into an existing sessions file; ACCOUNT:NAME keeps a seeded account under another session name.
  const sessions = existsSync(a.out) ? JSON.parse(readFileSync(a.out, 'utf8')) : {};
  for (const spec of (a.accounts ?? 'ADMIN,TEACHER,PREPARER').split(',')) {
    const [key, name = key] = spec.split(':');
    const email = creds.get(`SYNTH_${key}_EMAIL`);
    const password = creds.get(`SYNTH_${key}_PASSWORD`);
    if (!email || !password) throw new Error(`credentials for ${key} missing from the seed file`);
    const session = webSessionClient(request);
    const login = await session.request('POST', '/api/v1/auth/web-session/login', { body: { email, password } });
    const cookie = (login.headers['set-cookie'] ?? []).find((c) => c.startsWith(`${COOKIE}=`))?.split(';')[0];
    const csrf = login.json?.data?.csrfToken;
    const steps = [`login ${login.status}`];
    if (login.status !== 200 || !cookie || !csrf) {
      console.log(`FAIL ${key}: ${steps.join(', ')} ${errorCode(login) ?? ''}`);
      process.exitCode = 1;
      continue;
    }
    let roles = await session.request('GET', '/api/v1/auth/roles');
    steps.push(`roles ${roles.status}`);
    if (roles.status === 403 && errorCode(roles) === 'MFA_REQUIRED') {
      const secret = creds.get(`SYNTH_${key}_TOTP_SECRET`);
      if (!secret) throw new Error(`MFA required for ${key} but no enrolled TOTP secret in the seed file`);
      const factors = await session.request('GET', '/api/v1/auth/web-session/mfa/factors');
      const list = factors.json?.data ?? factors.json;
      const refs = Array.isArray(list) ? list.map((f) => f?.factor_ref).filter((r) => typeof r === 'string') : [];
      if (refs.length !== 1) throw new Error(`expected exactly one enrolled factor for ${key}, found ${refs.length}`);
      const challenge = await session.request('POST', '/api/v1/auth/web-session/mfa/challenge', {
        headers: { Cookie: cookie, 'x-bp-csrf': csrf },
        body: { factor_ref: refs[0], code: totp(base32(secret)) },
      });
      steps.push(`mfa-challenge ${challenge.status}`);
      roles = await session.request('GET', '/api/v1/auth/roles');
      steps.push(`roles ${roles.status}`);
    }
    if (roles.status !== 200) {
      console.log(`FAIL ${key}: ${steps.join(', ')}`);
      process.exitCode = 1;
      continue;
    }
    sessions[name] = { cookie: session.cookie, csrf: session.csrf };
    console.log(`PASS ${key} as ${name}: ${steps.join(', ')}`);
  }
  writeFileSync(a.out, JSON.stringify(sessions), { mode: 0o600, flag: 'w' });
  console.log(`sessions kept for ${Object.keys(sessions).join(',')} (values not printed)`);
}

if (process.argv[1] && resolve(process.argv[1]) === resolve(new URL(import.meta.url).pathname)) {
  main().catch((error) => {
    console.error(`signin-practice: ${error.message}`);
    process.exitCode = 1;
  });
}
