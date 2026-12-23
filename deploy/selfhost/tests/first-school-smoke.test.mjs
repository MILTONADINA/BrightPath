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
  step14Verdict,
  STEP14_LINE,
  STEP14_GAPS,
  STEP14_PROFILE,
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
    policyReadback = {},
    gapCatalogue,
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
      } else if (req.url.endsWith('/policies/current')) {
        assert.equal(req.method, 'GET');
        data = {
          id: policy.id,
          status: 'published',
          version_no: 1,
          configuration: {
            statuses: ['PRESENT'],
            sessions: [{ id: 'smoke' }],
            correction_window_days: 0,
          },
          ...policyReadback,
        };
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
        ...(gapCatalogue ? { gapCatalogue } : {}),
        output: (line) => lines.push(line),
        now: () => clock,
        sleep: async (ms) => {
          assert.equal(ms, 31000);
          clock += ms;
        },
      }),
  };
}

const PASS_LINE = 'STEP14 verdict PASS scope=administrator-aal2-tenant-school-read-school-write-readback';
const FAIL_GAPS = 'STEP14 verdict FAIL at=academic-year enabled-gaps=7';
const gapNames = [
  'academic-year',
  'calendar',
  'class',
  'learner',
  'enrolment',
  'attendance-mark',
  'attendance-readback',
];
const gapText = (g) =>
  `STEP14 ${g.name} GAP ${g.reason} requirement=${g.requirement} profile-line=${g.line} ${g.status}`;

test('real DTO sequence, rotated cookie/CSRF and readback; enabled-row GAPs make the verdict FAIL', async (t) => {
  const f = await fixture(t);
  assert.deepEqual(await f.run(), { status: 'FAIL', exitCode: 1, gaps: 7, enabledGaps: 7 });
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
      'GET /api/v1/attendance/policies/current',
    ]
  );
  // The acceptance write and its independent readback were observed...
  assert.ok(f.lines.includes('STEP14 level-create PASS status=201'));
  assert.ok(f.lines.includes('STEP14 level-readback PASS status=200'));
  // ...but every GAP names an enabled profile row, so the step does not pass.
  assert.deepEqual(
    f.lines.filter((line) => / GAP /.test(line)),
    gapNames.map((name) => gapText(STEP14_GAPS[name]))
  );
  // The policy write is confirmed by the catalogued GET /attendance/policies/current readback.
  assert.ok(f.lines.includes('STEP14 attendance-policy-readback PASS status=200'));
  assert.equal(f.lines.at(-1), FAIL_GAPS);
  assert.ok(f.lines.every((line) => STEP14_LINE.test(line)), 'every printed line has a forwardable shape');
  assert.ok(!f.lines.some((line) => line.startsWith('STEP14 verdict PASS')));
});

test('without an admitted schema variant the acceptance write is BLOCKED; enabled-row GAPs still make it FAIL', async (t) => {
  const f = await fixture(t, { variant: null });
  assert.deepEqual(await f.run(), { status: 'FAIL', exitCode: 1, gaps: 7, enabledGaps: 7 });
  assert.deepEqual(f.errors, []);
  const paths = f.requests.map((r) => `${r.method} ${r.path}`);
  assert.ok(paths.includes(`GET /api/v1/academic/level-structures/in-force?organization_id=${id(4)}`));
  assert.ok(!paths.includes('POST /api/v1/academic/level-structures'));
  assert.ok(f.lines.includes('STEP14 level-date PASS status=200'));
  assert.ok(f.lines.includes('STEP14 level BLOCKED requires-admitted-schema-variant'));
  assert.ok(f.lines.includes('STEP14 attendance-policy-publish PASS status=201'));
  assert.equal(f.lines.at(-1), FAIL_GAPS);
});

// If every GAP were on an excluded row (a hypothetical profile), the served run decides on the write.
const excludedCatalogue = Object.fromEntries(
  Object.entries(STEP14_GAPS).map(([k, g]) => [k, { ...g, status: 'excluded' }])
);

test('with only excluded-row GAPs: PASS needs the confirmed readback; a BLOCKED write is NOT_REACHED', async (t) => {
  const passed = await fixture(t, { gapCatalogue: excludedCatalogue });
  assert.deepEqual(await passed.run(), { status: 'PASS', exitCode: 0, gaps: 7, enabledGaps: 0 });
  assert.equal(passed.lines.at(-1), `${PASS_LINE} gaps=7`);
  assert.ok(passed.lines.includes('STEP14 level-readback PASS status=200'));
  const blocked = await fixture(t, { gapCatalogue: excludedCatalogue, variant: null });
  assert.deepEqual(await blocked.run(), { status: 'NOT_REACHED', exitCode: 2, gaps: 7, enabledGaps: 0 });
  assert.equal(blocked.lines.at(-1), 'STEP14 verdict NOT_REACHED at=level');
  assert.ok(!blocked.lines.some((line) => line.startsWith('STEP14 level-readback')));
  for (const f of [passed, blocked]) {
    assert.deepEqual(f.errors, []);
    assert.ok(f.lines.every((line) => STEP14_LINE.test(line)));
  }
});

test('verdict rule: enabled GAP is FAIL, unconfirmed write is NOT_REACHED, PASS only with readback and excluded GAPs', () => {
  const excluded = { name: 'x', status: 'excluded' };
  const enabled = { name: 'class', status: 'enabled' };
  const v = (input) => step14Verdict({ gaps: [], confirmed: false, blocked: null, ...input });
  assert.deepEqual(v({ gaps: [excluded], confirmed: true }), {
    line: `${PASS_LINE} gaps=1`,
    result: { status: 'PASS', exitCode: 0, gaps: 1, enabledGaps: 0 },
  });
  assert.equal(v({ confirmed: true }).line, `${PASS_LINE} gaps=0`);
  assert.deepEqual(v({ gaps: [excluded], blocked: 'level' }), {
    line: 'STEP14 verdict NOT_REACHED at=level',
    result: { status: 'NOT_REACHED', exitCode: 2, gaps: 1, enabledGaps: 0 },
  });
  // A confirmed readback never outweighs a GAP on an enabled row.
  for (const confirmed of [true, false])
    assert.deepEqual(v({ gaps: [excluded, enabled], confirmed, blocked: confirmed ? null : 'level' }), {
      line: 'STEP14 verdict FAIL at=class enabled-gaps=1',
      result: { status: 'FAIL', exitCode: 1, gaps: 2, enabledGaps: 1 },
    });
  for (const input of [{ gaps: [excluded], confirmed: true }, { blocked: 'level' }, { gaps: [enabled] }])
    assert.match(v(input).line, STEP14_LINE);
});

test('every GAP is tied to the exact profile line that enables or excludes its requirement row', async () => {
  const profile = (await readFile(STEP14_PROFILE, 'utf8')).split('\n');
  const at = (prefix) => profile.findIndex((l) => l.startsWith(prefix)) + 1;
  const listA = at('### A. '),
    listB = at('### B. '),
    surface = at('## 4. ');
  assert.ok(listA > 0 && listB > listA && surface > listB, 'profile section headings moved');
  assert.deepEqual(Object.keys(STEP14_GAPS), gapNames);
  for (const g of Object.values(STEP14_GAPS)) {
    const text = profile[g.line - 1] ?? '';
    assert.ok(text.includes(`\`${g.requirement}\``), `${g.name}: line ${g.line} does not name ${g.requirement}`);
    const inA = g.line > listA && g.line < listB;
    const inBC = g.line > listB && g.line < surface;
    assert.equal(g.status, inA ? 'enabled' : inBC ? 'excluded' : 'unplaced', `${g.name}: profile line ${g.line}`);
    // A list-A row in a table names the row once; an enabled GAP can never hide as excluded.
    if (inA) assert.match(text, /^\| \d+ \| `BP-/);
  }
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
    'STEP14 level BLOCKED requires-admitted-schema-variant',
    gapText(STEP14_GAPS.class),
    `${PASS_LINE} gaps=0`,
    'STEP14 verdict FAIL at=login',
    FAIL_GAPS,
    'STEP14 verdict NOT_REACHED at=level',
    'STEP14 first-school NOT_REACHED product-gaps',
    'STEP14 class GAP no-catalogued-cohort-readback',
    `STEP14 login PASS status=200 ${password}`,
    'STEP14 mfa-enroll REFUSED status=404 code=SMOKE_PASSWORD_X',
    'Error: boom',
  ].join('\n');
  assert.deepEqual(step14Evidence(stdout, [email, 'SMOKE_PASSWORD_X']), [
    'STEP14 login PASS status=200',
    'STEP14 mfa-enroll REFUSED status=404 code=RELEASE.OPERATION.DISABLED',
    'STEP14 level BLOCKED requires-admitted-schema-variant',
    gapText(STEP14_GAPS.class),
    `${PASS_LINE} gaps=0`,
    'STEP14 verdict FAIL at=login',
    FAIL_GAPS,
    'STEP14 verdict NOT_REACHED at=level',
  ]);
});

test('refusal stops immediately with exact status and error code at every request', async (t) => {
  for (let index = 0; index < 12; index++) {
    const f = await fixture(t, { refuseAt: index });
    await assert.rejects(f.run(), { message: 'SMOKE_STOP' });
    assert.deepEqual(f.errors, []);
    assert.equal(f.requests.length, index + 1);
    assert.match(f.lines.at(-2), /REFUSED status=404 code=RELEASE\.OPERATION\.DISABLED$/);
    assert.equal(f.lines.at(-1), `STEP14 verdict FAIL at=${f.lines.at(-2).split(' ')[1]}`);
    assert.ok(!f.lines.some((line) => line.includes('NOT_REACHED') || line.startsWith('STEP14 verdict PASS')));
    assert.equal(f.lines.filter((line) => line.startsWith('STEP14 verdict ')).length, 1);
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

test('policy readback replaces the removed GAP only with the same published policy and configuration', async (t) => {
  assert.equal(STEP14_GAPS['attendance-policy-readback'], undefined);
  assert.equal(STEP14_GAPS['attendance-readback'].reason, 'roster-read-requires-configured-session');
  for (const policyReadback of [
    { id: id(99) },
    { status: 'draft' },
    { configuration: { ...configuration, statuses: ['ABSENT'] } },
  ]) {
    const f = await fixture(t, { policyReadback, gapCatalogue: excludedCatalogue });
    await assert.rejects(f.run(), { message: 'SMOKE_STOP' });
    assert.deepEqual(f.errors, []);
    assert.deepEqual(f.lines.slice(-2), [
      'STEP14 attendance-policy-readback REFUSED status=200 code=RESPONSE_MISMATCH',
      'STEP14 verdict FAIL at=attendance-policy-readback',
    ]);
    assert.equal(f.requests.at(-1).path, '/api/v1/attendance/policies/current');
  }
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
    // Catalogued creates whose rows stay GAPs only for want of an independent readback.
    'POST /api/v1/academic/calendar-years',
    'GET /api/v1/academic/calendar-years',
    'GET /api/v1/academic/calendars',
    'GET /api/v1/academic/cohorts',
    'POST /api/v1/schools/:organizationId/learner-onboarding',
    'GET /api/v1/attendance/policies/current',
    'GET /api/v1/attendance/configured-sessions/:id/roster',
  ]) {
    assert.ok(catalogue.includes(`binding: '${binding}'`), binding);
  }
  // The GAP reasons claim no catalogued readback: no catalogued GET serves those resources.
  // (A grade-history read keyed by a learner id is not a learner-record readback.)
  // attendance/policies and configured-sessions GETs are catalogued (asserted above); the
  // attendance-readback GAP now rests on the missing configured session, not on a missing read.
  // The calendar and cohort lists are catalogued now; their STEP14 GAP lines stay
  // until the smoke reads them back.
  for (const resource of ['learners', 'learner-onboarding'])
    assert.equal(new RegExp(`'GET /api/v1/[^']*${resource}`).test(catalogue), false, resource);
  for (const binding of [
    'POST /api/v1/academic-years',
    'POST /api/v1/classes',
    'POST /api/v1/students',
    'POST /api/v1/attendance/records/bulk',
  ]) {
    assert.equal(catalogue.includes(`binding: '${binding}'`), false, binding);
  }
});

test('runbook section 14 and the practice README state the ruled verdict, not a write-only PASS', async () => {
  const runbook = await readFile('docs/deployment/HOSTED_RUNBOOK.md', 'utf8');
  const flat = (text) => text.replace(/\s+/g, ' ');
  const section = flat(runbook.slice(runbook.indexOf('## 14. '), runbook.indexOf('## 15. ')));
  const readme = flat(await readFile('deploy/selfhost/practice/README.md', 'utf8'));
  assert.ok(section.startsWith('## 14. '));
  // Restored BASE sentence (verdict finding 1).
  assert.ok(
    section.includes(
      'All rows remain NOT REACHED until their actual served effects and independent readbacks are observed.'
    )
  );
  for (const text of [section, readme]) {
    assert.ok(text.includes(`${PASS_LINE} gaps=<n>`));
    assert.ok(text.includes('enabled-gaps=<n>'));
    assert.ok(text.includes('STEP14 verdict NOT_REACHED at=<step>'));
    assert.ok(!text.includes('read-school-write gaps='), 'the write-only PASS scope is gone');
  }
  assert.ok(!section.includes('There is no third outcome'));
  assert.ok(section.includes('independent readback'));
  // Every GAP's row and profile line is named in the section 14 table.
  for (const g of Object.values(STEP14_GAPS))
    assert.ok(section.includes(`\`${g.requirement}\` (profile line ${g.line})`), g.name);
});

test('a *.localhost origin must resolve to loopback only before any credential is sent (verdict finding 4)', async () => {
  const attempt = async (lookup) => {
    const lines = [];
    const error = await firstSchoolSmoke({
      baseUrl: 'https://bp-job.localhost:1/',
      email,
      password,
      tenantId: id(1),
      schoolId: id(4),
      output: (line) => lines.push(line),
      lookup,
    }).catch((e) => e);
    return { lines, message: error?.message };
  };
  const refused = ['STEP14 origin-resolve REFUSED status=0 code=LOCALHOST_NOT_LOOPBACK', 'STEP14 verdict FAIL at=origin-resolve'];
  for (const lookup of [
    async () => [{ address: '10.0.0.5', family: 4 }],
    async () => [{ address: '127.0.0.1', family: 4 }, { address: '192.0.2.1', family: 4 }],
    async () => [],
    async () => {
      throw new Error('ENOTFOUND');
    },
  ]) {
    assert.deepEqual(await attempt(lookup), { lines: refused, message: 'SMOKE_STOP' });
  }
  // Loopback passes the check; the request itself then meets the (closed) port as a transport FAIL.
  for (const address of ['127.0.0.1', '::1']) {
    const r = await attempt(async (host, options) => {
      assert.equal(host, 'bp-job.localhost');
      assert.deepEqual(options, { all: true });
      return [{ address, family: address.includes(':') ? 6 : 4 }];
    });
    assert.equal(r.lines[0], 'STEP14 login REFUSED status=0 code=TRANSPORT_FAILED');
    for (const line of r.lines) assert.match(line, STEP14_LINE);
  }
});
