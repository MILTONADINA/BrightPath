// End-to-end step-14 handoff (rehearsal D2-D4): the real runFirstSchoolSmoke spawns the real
// first-school-smoke.mjs CLI against a self-signed HTTPS server in a separate process. It proves
// the child trusts exactly the stack's own CA (never TLS-off, never an inherited override), that the
// provisioning result is the smoke's input, and that the STEP14 evidence reaches the custodian ledger.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { request as httpsRequest } from 'node:https';
import { tmpdir } from 'node:os';
import { dirname, join, posix } from 'node:path';
import { once } from 'node:events';
import { runFirstSchoolSmoke } from '../practice/rehearsal.mjs';
import { evidenceLines } from '../practice/custodian-run.mjs';

const tenant = '00000000-0000-4000-8000-000000000001';
const school = '00000000-0000-4000-8000-000000000004';
const session = { email: 'administrator@example.test', password: 'test-password-handoff-1' };

function certificate(dir, name) {
  const r = spawnSync('openssl', ['req', '-x509', '-newkey', 'ec', '-pkeyopt', 'ec_paramgen_curve:prime256v1',
    '-nodes', '-subj', '/CN=127.0.0.1', '-addext', 'subjectAltName=IP:127.0.0.1', '-days', '1',
    '-keyout', join(dir, `${name}.key`), '-out', join(dir, `${name}.crt`)], { encoding: 'utf8' });
  assert.equal(r.status, 0, 'openssl must generate the throwaway certificate');
  return join(dir, `${name}.crt`);
}

// The server answers login and status, then refuses MFA enrolment as an unadmitted operation, so the
// run ends in a FAIL verdict without the smoke's real 31 s TOTP wait. Its error message carries the
// password to prove no response text is forwarded.
const serverSource = `
import { createServer } from 'node:https';
import { readFileSync } from 'node:fs';
const [key, cert, tenant] = process.argv.slice(2);
const server = createServer({ key: readFileSync(key), cert: readFileSync(cert) }, (req, res) => {
  console.log('REQUEST ' + req.method + ' ' + req.url);
  req.resume();
  req.on('end', () => {
    res.setHeader('Content-Type', 'application/json');
    if (req.url.endsWith('/login')) {
      res.setHeader('Set-Cookie', '__Host-bp_session=test-cookie-1; Secure; HttpOnly; Path=/');
      res.end(JSON.stringify({ data: { csrfToken: 'test-csrf-1' } }));
    } else if (req.url.endsWith('/status')) {
      res.end(JSON.stringify({ data: { principal: { tenantId: tenant, userId: 'user-1', mustChangePassword: false } } }));
    } else {
      res.statusCode = 404;
      res.end(JSON.stringify({ error: { code: 'RELEASE.OPERATION.DISABLED', message: 'test-password-handoff-1' } }));
    }
  });
});
server.listen(0, '127.0.0.1', () => console.log('PORT ' + server.address().port));
process.stdin.on('end', () => server.close()).resume();
`;

async function stack(t) {
  const dir = mkdtempSync(join(tmpdir(), 'bp-job-handoff-'));
  const good = certificate(dir, 'leaf');
  const wrong = certificate(dir, 'other');
  writeFileSync(join(dir, 'server.mjs'), serverSource);
  const server = spawn(process.execPath, [join(dir, 'server.mjs'), join(dir, 'leaf.key'), good, tenant],
    { stdio: ['pipe', 'pipe', 'inherit'] });
  t.after(() => { server.stdin.end(); server.kill(); });
  let log = '';
  server.stdout.on('data', (b) => { log += b; });
  while (!/PORT \d+/.test(log)) await once(server.stdout, 'data');
  const port = Number(/PORT (\d+)/.exec(log)[1]);
  // spawnSync blocks this event loop, so the server's request log is read only after it drains:
  // a probe request answered by the server proves every earlier line has been received.
  const requests = async () => {
    const marker = `REQUEST GET /drain-${Math.random().toString(36).slice(2)}`;
    await new Promise((ok) => {
      const q = httpsRequest({ host: '127.0.0.1', port, path: marker.slice(12), ca: readFileSync(good), timeout: 5000 },
        (r) => { r.resume(); r.on('end', ok); });
      q.on('error', ok);
      q.end();
    });
    const deadline = Date.now() + 5000;
    while (!log.includes(marker) && Date.now() < deadline) await new Promise((r) => setTimeout(r, 20));
    assert.ok(log.includes(marker), 'server log drained');
    return log.split('\n').filter((l) => l.startsWith('REQUEST ') && !l.includes('/drain-'));
  };
  return { good, wrong, origin: `https://127.0.0.1:${port}`, requests };
}

// What the custodian hands the driver: operator inputs, plus planted overrides that must not reach the smoke.
const custodianEnv = { PATH: process.env.PATH, HOME: process.env.HOME ?? '/tmp',
  BP_PRACTICE_OPERATOR_PASSWORD: 'test-operator-secret-1', NODE_TLS_REJECT_UNAUTHORIZED: '0',
  NODE_OPTIONS: '--use-system-ca' };

function handoff(origin, caFile) {
  const printed = [];
  let error;
  try {
    runFirstSchoolSmoke({ origin, caFile, provisioned: { tenant_id: tenant, organization_ids: [school] },
      session, env: custodianEnv, out: (line) => printed.push(line) });
  } catch (e) { error = e.message; }
  return { printed, error };
}

test('with the stack CA the real smoke reaches the server over TLS and its STEP14 lines reach the ledger', async (t) => {
  const s = await stack(t);
  const { printed, error } = handoff(s.origin, s.good);
  assert.equal(error, 'FIRST_SCHOOL_SMOKE_REFUSED');
  assert.deepEqual(printed, [
    'STEP14 login PASS status=200',
    'STEP14 administrator-session PASS status=200',
    'STEP14 mfa-enroll REFUSED status=404 code=RELEASE.OPERATION.DISABLED',
    'STEP14 verdict FAIL at=mfa-enroll',
  ]);
  assert.deepEqual(await s.requests(), ['REQUEST POST /api/v1/auth/web-session/login',
    'REQUEST GET /api/v1/auth/web-session/status', 'REQUEST POST /api/v1/auth/web-session/mfa/enroll']);
  // rehearsal.mjs prints these on stdout; the custodian forwards exactly them.
  assert.deepEqual(evidenceLines(printed.join('\n'), [session.email, session.password]), printed);
  assert.ok(!printed.join('\n').includes(session.password));
});

test('an untrusted certificate is a transport FAIL even when the caller environment tries to switch TLS off', async (t) => {
  const s = await stack(t);
  const { printed, error } = handoff(s.origin, s.wrong);
  assert.equal(error, 'FIRST_SCHOOL_SMOKE_REFUSED');
  assert.deepEqual(printed, ['STEP14 login REFUSED status=0 code=TRANSPORT_FAILED', 'STEP14 verdict FAIL at=login']);
  assert.deepEqual(await s.requests(), []);
});

test('the superseded positional invocation (school, variant) is refused before any request', async (t) => {
  const s = await stack(t);
  const r = spawnSync(process.execPath, ['deploy/selfhost/practice/first-school-smoke.mjs', `${s.origin}/`, school,
    '00000000-0000-4000-8000-000000000005'], { input: JSON.stringify(session), encoding: 'utf8',
    env: { PATH: process.env.PATH, NODE_EXTRA_CA_CERTS: s.good } });
  assert.equal(r.status, 1);
  assert.equal(r.stdout, 'STEP14 verdict FAIL at=inputs\n');
  assert.deepEqual(await s.requests(), []);
});

test('D2 wiring: main() hands the smoke the stack CA the driver trusts, and loads without the smoke file', async () => {
  const source = readFileSync('deploy/selfhost/practice/rehearsal.mjs', 'utf8');
  // The driver's own HTTPS client trusts exactly this file; the smoke must get the same one.
  assert.match(source, /const ca = readFileSync\(join\(run, 'certs\/leaf\.crt'\)\);/);
  assert.match(source, /smoke: existsSync\(smokePath\) \? async \(\{ provisioned, session \}\) => runFirstSchoolSmoke\(\{\s*origin: origin\.origin, caFile: join\(run, 'certs\/leaf\.crt'\),[^}]*provisioned, session, env,\s*\}\)/);
  // A missing smoke keeps its FIRST_SCHOOL_SMOKE_MISSING refusal: nothing imports the smoke statically.
  // Copy rehearsal.mjs's static relative-import closure (deploy/selfhost layout kept), never the smoke.
  const dir = mkdtempSync(join(tmpdir(), 'bp-no-smoke-'));
  const seen = new Set();
  const visit = (rel) => {
    if (seen.has(rel)) return;
    seen.add(rel);
    assert.notEqual(rel, 'practice/first-school-smoke.mjs', 'rehearsal.mjs must not load the smoke statically');
    const text = readFileSync(join('deploy/selfhost', rel), 'utf8');
    mkdirSync(join(dir, dirname(rel)), { recursive: true });
    writeFileSync(join(dir, rel), text);
    for (const m of text.matchAll(/^(?:import|export) [^;]*? from '(\.{1,2}\/[^']+)';$/gms))
      visit(posix.normalize(posix.join(posix.dirname(rel), m[1])));
  };
  visit('practice/rehearsal.mjs');
  assert.ok(seen.size >= 3, [...seen].join(','));
  const mod = await import(join(dir, 'practice/rehearsal.mjs'));
  assert.equal(typeof mod.runFirstSchoolSmoke, 'function');
});

// Verdict finding 3: this file alone must kill a dropped private-value filter (M1) and a dropped
// PASS-verdict requirement (M5), not only the smoke and custodian suites.
test('the handoff drops a STEP14-shaped line carrying a credential and refuses exit 0 without the exact PASS', () => {
  const custody = { email: 'administrator@example.test', password: 'HANDOFF_PASSWORD_LONG_1' };
  const run = (status, lines) => {
    const printed = [];
    let error;
    try {
      runFirstSchoolSmoke({ origin: 'https://127.0.0.1:1', caFile: '/run/certs/leaf.crt',
        provisioned: { tenant_id: tenant, organization_ids: [school] }, session: custody, env: custodianEnv,
        spawn: () => ({ status, stdout: lines.join('\n') }), out: (line) => printed.push(line) });
    } catch (e) { error = e.message; }
    return { printed, error };
  };
  const pass = 'STEP14 verdict PASS scope=administrator-aal2-tenant-school-read-school-write-readback gaps=0';
  // M1: a well-formed line whose code is the credential never reaches the ledger.
  const leaked = run(0, ['STEP14 login PASS status=200', `STEP14 mfa-enroll REFUSED status=404 code=${custody.password}`, pass]);
  assert.equal(leaked.error, undefined);
  assert.deepEqual(leaked.printed, ['STEP14 login PASS status=200', pass]);
  // M5: exit 0 is not enough; FAIL, NOT_REACHED, the former write-only scope or no verdict all refuse.
  for (const verdict of ['STEP14 verdict FAIL at=academic-year enabled-gaps=8', 'STEP14 verdict NOT_REACHED at=level',
    'STEP14 verdict PASS scope=administrator-aal2-tenant-school-read-school-write gaps=8', 'STEP14 login PASS status=200']) {
    const r = run(0, [verdict]);
    assert.equal(r.error, 'FIRST_SCHOOL_SMOKE_REFUSED', verdict);
    assert.deepEqual(r.printed, [verdict]);
  }
});
