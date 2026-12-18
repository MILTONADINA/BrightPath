import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { spawn } from 'node:child_process';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import {
  firstSchoolSmoke,
  smokeTotp,
  parseSmokeArgs,
  step14Evidence,
  STEP14_LINE,
} from '../practice/first-school-smoke.mjs';

const id = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const email = 'smoke@example.test';
const password = 'test-password-1';
const secret = 'AAAAAAAAAAAAAAAA';
const uri = `otpauth://totp/smoke?secret=${secret}`;
const uuid = /^[0-9a-f-]{14}4[0-9a-f-]{21}$/;
const configuration = {
  sessions: [{ id: 'smoke' }],
  statuses: ['PRESENT'],
  correction_window_days: 0,
};

test('TOTP agrees with independent HMAC-SHA1 zero-seed vectors', () => {
  assert.equal(smokeTotp(secret, 60000), '073348');
  assert.equal(smokeTotp(secret, 91000), '887919');
  assert.throws(() => smokeTotp('!', 60000), /TOTP_ENCODING_INVALID/);
});

async function fixture(
  t,
  {
    refuseAt = -1,
    errorCode = 'RELEASE.OPERATION.DISABLED',
    mismatch = false,
    variant = id(5),
    principalTenant = id(1),
  } = {}
) {
  const requests = [],
    lines = [],
    errors = [];
  let clock = 60000,
    csrf = '',
    cookie = '',
    structure = null,
    policy;
  const server = createServer(async (req, res) => {
    try {
      let raw = '';
      for await (const chunk of req) raw += chunk;
      const body = raw ? JSON.parse(raw) : undefined;
      const index = requests.length;
      requests.push({ method: req.method, path: req.url, body });
      assert.equal(req.headers.origin, `http://127.0.0.1:${server.address().port}`);
      assert.equal(req.headers['sec-fetch-site'], 'same-origin');
      assert.equal(req.headers['sec-fetch-mode'], 'cors');
      assert.equal(req.headers['sec-fetch-dest'], 'empty');
      if (index) {
        assert.equal(req.headers.cookie, cookie);
        if (req.method !== 'GET') assert.equal(req.headers['x-bp-csrf'], csrf);
      }
      const rotate = () => {
        csrf = `test-csrf-${index}`;
        cookie = `__Host-bp_session=test-session-${index}`;
        res.setHeader('Set-Cookie', `${cookie}; Secure; HttpOnly; Path=/; SameSite=Lax`);
      };
      let data;
      if (req.url.endsWith('/login')) {
        assert.deepEqual(body, { email, password });
        rotate();
        data = { csrfToken: csrf, subjectReference: 'test-subject-1' };
      } else if (req.url.endsWith('/status')) {
        assert.equal(req.method, 'GET');
        data = {
          csrfToken: csrf,
          principal: {
            tenantId: principalTenant,
            userId: id(2),
            mustChangePassword: false,
            assurance: index > 4 ? 'aal2' : 'aal1',
            mfaRequired: index < 4,
          },
        };
      } else if (req.url.endsWith('/enroll')) {
        assert.deepEqual(Object.keys(body), ['intent_id']);
        assert.match(body.intent_id, uuid);
        data = { factor_ref: id(3), otpauth_uri: uri, expires_at: '2027-01-01T00:00:00Z' };
      } else if (req.url.endsWith('/verify') || req.url.endsWith('/challenge')) {
        assert.deepEqual(body, { factor_ref: id(3), code: smokeTotp(secret, clock) });
        if (req.url.endsWith('/challenge')) assert.equal(clock, 91000);
        rotate();
        data = {
          status: req.url.endsWith('/verify') ? 'ACTIVATED' : 'VERIFIED',
          sessions_revoked: false,
          csrfToken: csrf,
        };
      } else if (req.url.includes('/in-force')) {
        assert.equal(req.method, 'GET');
        assert.equal(
          req.url,
          `/api/v1/academic/level-structures/in-force?organization_id=${id(4)}`
        );
        data = {
          on_date: '2026-12-15',
          version: structure && { ...structure, id: mismatch ? id(99) : structure.id },
        };
      } else if (req.url.endsWith('/level-structures')) {
        assert.match(body.intent_id, uuid);
        assert.equal(req.headers['idempotency-key'], body.intent_id);
        assert.deepEqual(body, {
          intent_id: body.intent_id,
          organization_id: id(4),
          schema_variant_id: id(5),
          effective_from: '2026-12-15',
          levels: [{ code: 'smoke_1', name: 'Synthetic smoke level', ordinal: 1 }],
        });
        structure = { ...body, id: id(6) };
        data = structure;
      } else if (req.url.endsWith('/policies')) {
        assert.match(body.intent_id, uuid);
        assert.deepEqual(body, { intent_id: body.intent_id, configuration });
        policy = { id: id(7), status: 'draft', version_no: 1, configuration };
        data = policy;
      } else if (req.url.endsWith('/publish')) {
        assert.equal(req.url, `/api/v1/attendance/policies/${id(7)}/publish`);
        assert.match(body.intent_id, uuid);
        assert.deepEqual(body, { intent_id: body.intent_id, base_version: 1 });
        data = {
          ...policy,
          status: 'published',
          configuration: {
            correction_window_days: 0,
            statuses: ['PRESENT'],
            sessions: [{ id: 'smoke' }],
          },
        };
      } else assert.fail(`Unexpected route ${req.url}`);
      assert.equal(req.method, body ? 'POST' : 'GET');
      const refused = index === refuseAt;
      res.writeHead(refused ? 404 : body && index > 5 ? 201 : 200, {
        'Content-Type': 'application/json',
      });
      // Include a credential-bearing message to prove error payloads aren't logged.
      res.end(
        JSON.stringify({
          data,
          ...(refused
            ? { error: { code: errorCode, message: `${password} ${secret} ${cookie} ${csrf}` } }
            : {}),
        })
      );
    } catch (error) {
      errors.push(error);
      res.writeHead(500);
      res.end('{}');
    }
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(
    () =>
      new Promise((resolve) => {
        server.close(resolve);
        server.closeAllConnections();
      })
  );
  return {
    requests,
    lines,
    errors,
    baseUrl: `http://127.0.0.1:${server.address().port}`,
    run: () =>
      firstSchoolSmoke({
        baseUrl: `http://127.0.0.1:${server.address().port}`,
        email,
        password,
        tenantId: id(1),
        schoolId: id(4),
        ...(variant ? { schemaVariantId: variant } : {}),
        output: (line) => lines.push(line),
        now: () => clock,
        sleep: async (ms) => {
          assert.equal(ms, 31000);
          clock += ms;
        },
      }),
  };
}

const PASS_LINE = 'STEP14 verdict PASS scope=administrator-aal2-tenant-school-read-school-write';

test('real DTO sequence, rotated cookie/CSRF, readback, honest gaps and a PASS verdict', async (t) => {
  const f = await fixture(t);
  assert.deepEqual(await f.run(), { status: 'PASS', exitCode: 0, gaps: 8 });
  assert.deepEqual(f.errors, []);
  assert.deepEqual(
    f.requests.map((r) => `${r.method} ${r.path}`),
    [
      'POST /api/v1/auth/web-session/login',
      'GET /api/v1/auth/web-session/status',
      'POST /api/v1/auth/web-session/mfa/enroll',
      'POST /api/v1/auth/web-session/mfa/verify',
      'POST /api/v1/auth/web-session/mfa/challenge',
      'GET /api/v1/auth/web-session/status',
      `GET /api/v1/academic/level-structures/in-force?organization_id=${id(4)}`,
      'POST /api/v1/academic/level-structures',
      `GET /api/v1/academic/level-structures/in-force?organization_id=${id(4)}`,
      'POST /api/v1/attendance/policies',
      `POST /api/v1/attendance/policies/${id(7)}/publish`,
    ]
  );
  for (const name of [
    'academic-year',
    'calendar',
    'class',
    'learner',
    'enrolment',
    'attendance-mark',
    'attendance-readback',
  ]) {
    assert.ok(f.lines.some((line) => line.startsWith(`STEP14 ${name} GAP `)));
  }
  assert.equal(f.lines.at(-1), `${PASS_LINE} gaps=8`);
  assert.ok(f.lines.every((line) => STEP14_LINE.test(line)), 'every printed line has a forwardable shape');
  assert.ok(!f.lines.some((line) => line.includes('NOT_REACHED')));
});

test('without an admitted schema variant the provisioned school is still read; level create is a GAP, verdict PASS', async (t) => {
  const f = await fixture(t, { variant: null });
  assert.deepEqual(await f.run(), { status: 'PASS', exitCode: 0, gaps: 9 });
  assert.deepEqual(f.errors, []);
  const paths = f.requests.map((r) => `${r.method} ${r.path}`);
  assert.ok(paths.includes(`GET /api/v1/academic/level-structures/in-force?organization_id=${id(4)}`));
  assert.ok(!paths.includes('POST /api/v1/academic/level-structures'));
  assert.ok(f.lines.includes('STEP14 level-date PASS status=200'));
  assert.ok(f.lines.includes('STEP14 level GAP requires-admitted-schema-variant'));
  assert.ok(f.lines.includes('STEP14 attendance-policy-publish PASS status=201'));
  assert.equal(f.lines.at(-1), `${PASS_LINE} gaps=9`);
});

test('a session in any tenant other than the provisioned one is FAIL before MFA or school effects', async (t) => {
  const f = await fixture(t, { principalTenant: id(98) });
  await assert.rejects(f.run(), { message: 'SMOKE_STOP' });
  assert.equal(f.requests.length, 2);
  assert.deepEqual(f.lines.slice(-2), [
    'STEP14 administrator-session REFUSED status=200 code=RESPONSE_MISMATCH',
    'STEP14 verdict FAIL at=administrator-session',
  ]);
});

test('provisioned tenant and school are required UUIDs before any request; the CLI parser refuses drift', async (t) => {
  const f = await fixture(t);
  for (const inputs of [
    { tenantId: undefined },
    { schoolId: undefined },
    { tenantId: 'tenant-1' },
    { schemaVariantId: 'variant-1' },
  ]) {
    await assert.rejects(
      firstSchoolSmoke({ baseUrl: f.baseUrl, email, password, tenantId: id(1), schoolId: id(4), ...inputs }),
      { message: 'SMOKE_INPUTS_REQUIRED' }
    );
  }
  assert.equal(f.requests.length, 0);
  assert.deepEqual(parseSmokeArgs(['https://x.test/', '--tenant', id(1), '--school', id(4)]), {
    baseUrl: 'https://x.test/',
    tenantId: id(1),
    schoolId: id(4),
  });
  assert.equal(
    parseSmokeArgs(['https://x.test/', '--school', id(4), '--tenant', id(1), '--schema-variant', id(5)])
      .schemaVariantId,
    id(5)
  );
  for (const argv of [
    ['https://x.test/', id(4), id(5)],
    ['https://x.test/', '--tenant', id(1)],
    ['https://x.test/', '--tenant', id(1), '--school', id(4), '--school', id(4)],
    ['https://x.test/', '--tenant', id(1), '--school', 'school-1'],
    ['https://x.test/', '--tenant', id(1), '--school', id(4), '--insecure', 'true'],
    ['--tenant', id(1), '--school', id(4)],
  ]) {
    assert.throws(() => parseSmokeArgs(argv), { message: 'SMOKE_ARGUMENT_REFUSED' }, argv.join(' '));
  }
});

test('step-14 evidence keeps exact shapes only and drops any line with a private value', () => {
  const stdout = [
    'STEP14 login PASS status=200',
    'STEP14 mfa-enroll REFUSED status=404 code=RELEASE.OPERATION.DISABLED',
    'STEP14 level GAP requires-admitted-schema-variant',
    `${PASS_LINE} gaps=9`,
    'STEP14 verdict FAIL at=login',
    'STEP14 first-school NOT_REACHED product-gaps',
    `STEP14 login PASS status=200 ${password}`,
    'STEP14 mfa-enroll REFUSED status=404 code=SMOKE_PASSWORD_X',
    'Error: boom',
  ].join('\n');
  assert.deepEqual(step14Evidence(stdout, [email, 'SMOKE_PASSWORD_X']), [
    'STEP14 login PASS status=200',
    'STEP14 mfa-enroll REFUSED status=404 code=RELEASE.OPERATION.DISABLED',
    'STEP14 level GAP requires-admitted-schema-variant',
    `${PASS_LINE} gaps=9`,
    'STEP14 verdict FAIL at=login',
  ]);
});

test('refusal stops immediately with exact status and error code at every request', async (t) => {
  for (let index = 0; index < 11; index++) {
    const f = await fixture(t, { refuseAt: index });
    await assert.rejects(f.run(), { message: 'SMOKE_STOP' });
    assert.deepEqual(f.errors, []);
    assert.equal(f.requests.length, index + 1);
    assert.match(f.lines.at(-2), /REFUSED status=404 code=RELEASE\.OPERATION\.DISABLED$/);
    assert.equal(f.lines.at(-1), `STEP14 verdict FAIL at=${f.lines.at(-2).split(' ')[1]}`);
    assert.ok(!f.lines.some((line) => line.includes('NOT_REACHED') || line.startsWith('STEP14 verdict PASS')));
  }
});

test('no secret, cookie, token, TOTP or credential payload appears in output', async (t) => {
  for (const options of [
    {},
    { refuseAt: 4 },
    { refuseAt: 4, errorCode: password },
    { refuseAt: 4, errorCode: secret },
  ]) {
    const f = await fixture(t, options);
    await f.run().catch((error) => assert.equal(error.message, 'SMOKE_STOP'));
    assert.deepEqual(f.errors, []);
    const output = f.lines.join('\n');
    for (const value of [
      email,
      password,
      secret,
      uri,
      '__Host-bp_session',
      'test-session-',
      'test-csrf-',
      smokeTotp(secret, 60000),
      smokeTotp(secret, 91000),
    ]) {
      assert.equal(output.includes(value), false, 'private value appeared in output');
    }
  }
});

test('read-back mismatch stops before later mutations', async (t) => {
  const f = await fixture(t, { mismatch: true });
  await assert.rejects(f.run(), { message: 'SMOKE_STOP' });
  assert.equal(f.requests.length, 9);
  assert.deepEqual(f.lines.slice(-2), [
    'STEP14 level-readback REFUSED status=200 code=RESPONSE_MISMATCH',
    'STEP14 verdict FAIL at=level-readback',
  ]);
  assert.deepEqual(f.errors, []);
});

test('CLI exits nonzero at uncatalogued MFA enrol, without printing credentials', async (t) => {
  const f = await fixture(t, { refuseAt: 2 });
  const child = spawn(
    process.execPath,
    [
      'deploy/selfhost/practice/first-school-smoke.mjs',
      f.baseUrl,
      '--tenant',
      id(1),
      '--school',
      id(4),
    ],
    { stdio: ['pipe', 'pipe', 'pipe'] }
  );
  let output = '';
  child.stdout.on('data', (b) => {
    output += b;
  });
  child.stderr.on('data', (b) => {
    output += b;
  });
  child.stdin.end(JSON.stringify({ email, password }));
  const [code] = await once(child, 'close');
  assert.equal(code, 1);
  assert.match(output, /STEP14 mfa-enroll REFUSED status=404 code=RELEASE\.OPERATION\.DISABLED/);
  assert.match(output, /STEP14 verdict FAIL at=mfa-enroll/);
  assert.equal(f.requests.length, 3);
  assert.equal(output.includes(password), false);
  assert.equal(output.includes('test-session-'), false);
  assert.deepEqual(f.errors, []);
});

test('mapped writes exist and documented missing operations remain gaps in this tree', async () => {
  const catalogue = await readFile(
    'backend/src/release-catalogue/release-catalogue.entries.ts',
    'utf8'
  );
  for (const binding of [
    'POST /api/v1/academic/level-structures',
    'GET /api/v1/academic/level-structures/in-force',
    'POST /api/v1/academic/calendars',
    'POST /api/v1/academic/cohorts',
    'POST /api/v1/attendance/policies',
    'POST /api/v1/attendance/configured-sessions',
    'POST /api/v1/attendance/configured-sessions/:id/commits',
  ]) {
    assert.ok(catalogue.includes(`binding: '${binding}'`), binding);
  }
  for (const binding of [
    'POST /api/v1/academic-years',
    'POST /api/v1/classes',
    'POST /api/v1/students',
    'POST /api/v1/attendance/records/bulk',
    'GET /api/v1/attendance/policies/current',
    'GET /api/v1/attendance/configured-sessions/:id/roster',
  ]) {
    assert.equal(catalogue.includes(`binding: '${binding}'`), false, binding);
  }
});
