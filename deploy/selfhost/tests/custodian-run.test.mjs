import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { syncBuiltinESMExports } from 'node:module';
import { custodianRun, scope, evidenceLines } from '../practice/custodian-run.mjs';
import { createOperator, BOOTSTRAP_COUNTS_SQL } from '../practice/custodian-stack.mjs';
import { runFirstSchoolSmoke } from '../practice/rehearsal.mjs';
import { publicationDriver } from '../practice/publication-driver.mjs';

function fixture({ refused = '', missing = '', repeat = 'refuses' } = {}) {
  const events = [], spawns = [], outputs = [], sensitive = [];
  const env = { DATABASE_URL: 'postgres://test:test@db/postgres', SUPABASE_SERVICE_ROLE_KEY: 'test-key-1',
    BFF_PORTAL_ORIGIN: 'https://practice.example' };
  sensitive.push(...Object.values(env));
  const entropy = n => Buffer.alloc(n, 1);
  const http = async (url, options = {}) => {
    const path = new URL(url).pathname;
    const body = options.body ? JSON.parse(options.body) : {};
    if (body.email) sensitive.push(body.email, body.password);
    if (options.headers?.Authorization) sensitive.push(options.headers.Authorization);
    let json;
    if (path === '/admin/users') { events.push('account'); json = { id: 'subject-1' }; }
    else if (path === '/token') json = { access_token: 'test-token-1' };
    else if (path === '/factors') { events.push('factor'); json = { id: 'factor-1', totp: { secret: 'AAAA' } }; }
    else if (path.endsWith('/challenge')) json = { id: 'challenge-1' };
    else if (path.endsWith('/verify')) { events.push('verify'); json = {}; }
    else if (path.endsWith('/login')) {
      assert.ok(options.headers.Origin === env.BFF_PORTAL_ORIGIN && options.headers['Sec-Fetch-Site'] === 'same-origin');
      events.push('login'); json = { csrfToken: 'test-token-2' };
    }
    else throw new Error('unexpected fixture path');
    sensitive.push('subject-1', 'factor-1', 'AAAA', 'binding-1', 'test-token-1', 'test-token-2', 'test-cookie-1', 'challenge-1');
    return { ok: path !== refused, headers: { getSetCookie: () => missing === 'cookie' ? [] : ['__Host-bp_session=test-cookie-1; Secure'] },
      json: async () => path === missing ? {} : json };
  };
  let bootstrapped = false, firstArgv;
  // Database state the protected CLI writes; counts() is the read-only readback the custodian runs.
  const db = { operator: 0, release_owner: 0, operator_audits: 0, owner_audits: 0, bootstrap_bindings: 0, binding_audits: 0 };
  const counts = async (sql, values) => {
    events.push('counts');
    assert.equal(sql, BOOTSTRAP_COUNTS_SQL);
    assert.deepEqual(values, ['subject-1', 'factor-1']);
    return Object.fromEntries(Object.entries(db).map(([k, v]) => [k, String(v)]));
  };
  const bootstrap = async (argv, grantEnv, out) => {
    // Stateful, as the protected CLI is: once granted, a repeat answers the generic refusal on the
    // wrapper's single out/err stream and writes nothing. `repeat` plants a non-refusing repeat.
    if (bootstrapped) {
      events.push('grant-repeat');
      // The repeat must be the identical call: a changed input could be refused for the input, not the state.
      if (JSON.stringify(argv) !== JSON.stringify(firstArgv)) { out('FIXTURE_REPEAT_ARGV_CHANGED'); return 1; }
      if (repeat === 'grants') { out('HOSTED_BOOTSTRAP_GRANTED grant_id=grant-2'); return 0; }
      if (repeat === 'silent') return 1;
      if (repeat === 'other') { out('HOSTED_BOOTSTRAP_REFUSED'); out('extra'); return 1; }
      // A refusal that still wrote something: the line and exit code alone cannot tell.
      if (repeat === 'writes') db.binding_audits += 1;
      out('HOSTED_BOOTSTRAP_REFUSED');
      return 1;
    }
    events.push('grant');
    sensitive.push(grantEnv.BP_BOOTSTRAP_CONFIRMATION);
    assert.ok(grantEnv.NODE_ENV === 'production' && grantEnv.BRIGHTPATH_BOOTSTRAP_DATABASE_HOST === 'db');
    assert.ok(argv.includes('--provider-factor-id'));
    if (refused === 'grant') return 1;
    if (missing !== 'counts') Object.assign(db, { operator: 1, release_owner: 1, operator_audits: 1, owner_audits: 1, bootstrap_bindings: 1, binding_audits: 1 });
    out('HOSTED_BOOTSTRAP_GRANTED grant_id=grant-1');
    if (missing !== 'grant') out('HOSTED_BOOTSTRAP_FACTOR_BOUND binding_id=binding-1');
    bootstrapped = true;
    firstArgv = argv;
    return 0;
  };
  const transport = {
    read: path => fs.readFileSync(path, 'utf8'),
    spawn: async (cmd, argv, options) => {
      spawns.push({ cmd, argv, options });
      if (cmd === 'docker') {
        const bundle = JSON.parse(options.input);
        assert.ok(bundle.helper === fs.readFileSync(new URL('../practice/custodian-stack.mjs', import.meta.url), 'utf8'));
        assert.ok(bundle.grant.includes('export async function runHostedBootstrap'));
        assert.ok(!bundle.grant.includes("createRequire(import.meta.url)"));
        const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
        new AsyncFunction(argv.at(-1));
        try {
          const account = await createOperator({ http, now: () => 0, counts }, env, bootstrap, entropy);
          sensitive.push(...Object.values(account));
          return { status: 0, stdout: JSON.stringify(account), stderr: 'test-key-1' };
        } catch { return { status: 1, stdout: 'test-key-1', stderr: 'test-token-1' }; }
      }
      events.push('driver');
      return { status: refused === 'driver' ? 1 : 0, stdout: 'test-key-1', stderr: 'test-token-1' };
    },
    ready: async () => { events.push('ready'); },
    out: line => outputs.push(line), err: line => outputs.push(line),
  };
  return { transport, spawns, outputs, sensitive, events };
}
const safe = (text, f) => !f.sensitive.some(value => value && text.includes(value));
const run = f => custodianRun(['preflight'], f.transport, { PATH: '/usr/bin', BP_PRACTICE_OPERATOR_EXTRA: 'test-token-1', CLOUD_SECRET: 'test-key-1' });

test('smoke handoff: provisioned tenant/leaf, optional observed variant, stack CA, no credential inheritance (D2-D4)', async () => {
  const f = fixture();
  const inner = f.transport.spawn;
  const smokeCalls = [], forwarded = [];
  const tenant = '00000000-0000-4000-8000-000000000001', school = '00000000-0000-4000-8000-000000000004';
  f.transport.spawn = async (cmd, argv, options) => {
    if (cmd === 'docker') return inner(cmd, argv, options);
    assert.equal(options.env.BP_PRACTICE_SCHEMA_VARIANT_ID, 'variant-1');
    assert.equal(options.env.CLOUD_SECRET, undefined);
    assert.equal(options.env.BP_PRACTICE_OPERATOR_EXTRA, undefined);
    const printed = [];
    runFirstSchoolSmoke({ origin: 'https://practice.example', caFile: '/run/certs/leaf.crt',
      schemaVariantId: options.env.BP_PRACTICE_SCHEMA_VARIANT_ID,
      provisioned: { tenant_id: tenant, organization_ids: [school] },
      session: { email: 'administrator@example.test', password: 'test-password-1' }, env: options.env,
      spawn: (...args) => { smokeCalls.push(args); return { status: 0, stdout: [
        'STEP14 login PASS status=200', 'noise test-password-1',
        'STEP14 verdict PASS scope=administrator-aal2-tenant-school-read-school-write-readback gaps=0'].join('\n') }; },
      out: line => printed.push(line),
    });
    forwarded.push(...printed);
    // As rehearsal.mjs prints them on its stdout, so the custodian sees them.
    return { status: 0, stdout: printed.join('\n') };
  };
  assert.equal(await custodianRun(['provision-onboard'], f.transport, {
    PATH: '/usr/bin', BP_PRACTICE_SCHEMA_VARIANT_ID: 'variant-1',
    CLOUD_SECRET: 'test-key-1', BP_PRACTICE_OPERATOR_EXTRA: 'test-token-1',
  }), 0);
  assert.equal(smokeCalls.length, 1);
  assert.deepEqual(smokeCalls[0][1].slice(1), ['https://practice.example', '--tenant', tenant, '--school', school,
    '--schema-variant', 'variant-1']);
  assert.deepEqual(JSON.parse(smokeCalls[0][2].input), {
    email: 'administrator@example.test', password: 'test-password-1',
  });
  // The smoke child gets only PATH/HOME and the stack's own CA: no operator input, no TLS-off switch.
  assert.deepEqual(smokeCalls[0][2].env, { PATH: '/usr/bin', NODE_EXTRA_CA_CERTS: '/run/certs/leaf.crt' });
  assert.ok(!JSON.stringify(smokeCalls[0][1]).includes('test-password-1'));
  // STEP14 evidence reaches the custodian ledger; nothing else from the smoke does.
  assert.deepEqual(forwarded, ['STEP14 login PASS status=200',
    'STEP14 verdict PASS scope=administrator-aal2-tenant-school-read-school-write-readback gaps=0']);
  assert.deepEqual(f.outputs.filter(line => line.startsWith('STEP14')), forwarded);
});

test('smoke handoff refuses without the CA or provisioning result, and a FAIL or verdict-less exit 0 is refused (D2-D4)', () => {
  const base = { origin: 'https://practice.example', caFile: '/run/certs/leaf.crt', env: { PATH: '/usr/bin' },
    provisioned: { tenant_id: 't', organization_ids: ['s'] }, session: { email: 'a@example.test', password: 'test-password-2' }, out: () => {} };
  const never = () => assert.fail('no spawn before inputs are complete');
  for (const missing of [{ caFile: undefined }, { caFile: '' }, { provisioned: { organization_ids: ['s'] } },
    { provisioned: { tenant_id: 't', organization_ids: [] } }, { session: { email: 'a@example.test' } },
    // A short credential would make the private-value filter erase legitimate evidence lines.
    { session: { email: 'a@example.test', password: 'p' } }, { session: { email: 'a@b', password: 'test-password-2' } }])
    assert.throws(() => runFirstSchoolSmoke({ ...base, ...missing, spawn: never }), /FIRST_SCHOOL_SMOKE_INPUTS_REQUIRED/);
  // No variant observed: none is supplied or invented.
  let argv;
  runFirstSchoolSmoke({ ...base, spawn: (_, a) => { argv = a; return { status: 0,
    stdout: 'STEP14 verdict PASS scope=administrator-aal2-tenant-school-read-school-write-readback gaps=0' }; } });
  assert.deepEqual(argv.slice(1), ['https://practice.example', '--tenant', 't', '--school', 's']);
  for (const result of [{ status: 1, stdout: 'STEP14 verdict FAIL at=login' }, { status: 0, stdout: '' },
    { status: 2, stdout: 'STEP14 verdict PASS scope=x gaps=1' }, { status: null, stdout: '' },
    // CTO ruling 2026-12-18: an enabled-row GAP is FAIL, a blocked acceptance NOT_REACHED, and a PASS
    // for any scope other than the readback-confirmed acceptance (the former write-only one) is refused.
    { status: 1, stdout: 'STEP14 verdict FAIL at=academic-year enabled-gaps=8' },
    { status: 2, stdout: 'STEP14 verdict NOT_REACHED at=level' },
    { status: 0, stdout: 'STEP14 verdict PASS scope=administrator-aal2-tenant-school-read-school-write gaps=8' }]) {
    const printed = [];
    assert.throws(() => runFirstSchoolSmoke({ ...base, spawn: () => result, out: l => printed.push(l) }), /FIRST_SCHOOL_SMOKE_REFUSED/);
    // The refused verdict is still evidence: printed before the refusal.
    assert.deepEqual(printed, result.stdout ? [result.stdout] : []);
  }
  // Each new verdict and GAP/BLOCKED shape passes the custodian's ledger filter unchanged.
  for (const line of ['STEP14 verdict FAIL at=academic-year enabled-gaps=8', 'STEP14 verdict NOT_REACHED at=level',
    'STEP14 level BLOCKED requires-admitted-schema-variant',
    'STEP14 class GAP no-catalogued-cohort-readback requirement=BP-ACADEMIC-COHORT-001 profile-line=105 enabled'])
    assert.deepEqual(evidenceLines(line, []), [line], line);
  assert.deepEqual(evidenceLines('STEP14 class GAP no-catalogued-cohort-readback', []), []);
});

test('INV-SEC-266 argv excludes generated inputs and stack secrets at every spawn', async () => {
  const f = fixture();
  assert.equal(await run(f), 0);
  assert.ok(safe(JSON.stringify(f.spawns.map(s => [s.cmd, s.argv])), f), 'argv custody violated');
  assert.equal(f.spawns.length, 2);
});

test('INV-SEC-266 filesystem write instrumentation observes no credential persistence', async () => {
  const writes = [], originals = new Map();
  const targets = [[fs, 'writeFileSync'], [fs, 'writeFile'], [fs, 'appendFileSync'], [fs, 'appendFile'],
    [fs, 'createWriteStream'], [fs, 'writeSync'], [fs, 'write'], [fs.promises, 'writeFile'], [fs.promises, 'appendFile']];
  for (const [object, name] of targets) {
    originals.set(object === fs ? name : `promise-${name}`, object[name]);
    object[name] = (...args) => { writes.push(args); throw new Error('filesystem write refused by test'); };
  }
  syncBuiltinESMExports();
  try {
    const f = fixture();
    assert.equal(await run(f), 0);
    assert.equal(writes.length, 0, 'custodian must not write any file');
  } finally {
    for (const [object, name] of targets) object[name] = originals.get(object === fs ? name : `promise-${name}`);
    syncBuiltinESMExports();
  }
});

test('INV-SEC-266 stdout and stderr never forward child output or exception text', async () => {
  const captured = [], out = process.stdout.write, err = process.stderr.write;
  process.stdout.write = chunk => { captured.push(String(chunk)); return true; };
  process.stderr.write = chunk => { captured.push(String(chunk)); return true; };
  const fixtures = [];
  try {
    for (const refused of ['', 'grant', 'driver']) {
      const f = fixture({ refused }); fixtures.push(f);
      f.transport.out = line => process.stdout.write(line);
      f.transport.err = line => process.stderr.write(line);
      assert.equal(await run(f), refused ? 1 : 0);
    }
    const f = fixture(); fixtures.push(f);
    f.transport.spawn = () => { throw new Error('test-key-1'); };
    f.transport.err = line => process.stderr.write(line);
    assert.equal(await run(f), 1);
  } finally { process.stdout.write = out; process.stderr.write = err; }
  for (const f of fixtures) assert.ok(safe(captured.join('\n'), f), 'output custody violated');
});

test('INV-SEC-266 missing or refused step stops with fixed code before driver and never retries', async () => {
  for (const missing of ['cookie']) {
    const f = fixture({ missing });
    assert.equal(await run(f), 1);
    assert.equal(f.spawns.length, 1);
    assert.deepEqual(f.outputs, ['PRACTICE_CUSTODIAN_REFUSED']);
  }
  for (const prepared of [{ status: 0, stdout: '{}' }, { status: null, stdout: '' }]) {
    const f = fixture();
    f.transport.spawn = (...args) => { f.spawns.push(args); return prepared; };
    assert.equal(await run(f), 1);
    assert.equal(f.spawns.length, 1);
    assert.deepEqual(f.outputs, ['PRACTICE_CUSTODIAN_REFUSED']);
  }
  for (const step of ['/admin/users', '/token', '/factors', '/factors/factor-1/challenge', '/factors/factor-1/verify',
    'grant', '/api/v1/auth/web-session/login']) {
    for (const mode of ['refused', 'missing']) {
      // Verification's empty success body is valid; refusal is still mandatory.
      if (mode === 'missing' && (step.endsWith('/verify') || step.endsWith('/login'))) continue;
      const f = fixture({ [mode]: step });
      assert.equal(await run(f), 1);
      assert.equal(f.spawns.length, 1);
      assert.equal(f.events.includes('driver'), false);
      assert.equal(f.events.filter(e => e === 'account').length, 1);
      assert.deepEqual(f.outputs, ['PRACTICE_CUSTODIAN_REFUSED']);
    }
  }
});

test('INV-SEC-266 runner scope matches constants read from frozen rehearsal source', async () => {
  const source = fs.readFileSync(new URL('../practice/rehearsal.mjs', import.meta.url), 'utf8');
  const project = /^const project = '([^']+)';$/m.exec(source)[1];
  const runDir = /^const allowedRun = '([^']+)';$/m.exec(source)[1];
  const f = fixture();
  assert.equal(await run(f), 0);
  const [docker, driver] = f.spawns;
  assert.equal(docker.argv[docker.argv.indexOf('--project-name') + 1], project);
  assert.equal(docker.argv[docker.argv.indexOf('--file') + 1], `${runDir}/compose.json`);
  assert.equal(docker.options.cwd, `${runDir}/repo`);
  assert.deepEqual(driver.argv, ['deploy/selfhost/practice/rehearsal.mjs', runDir, 'preflight']);
  assert.equal(driver.options.cwd, `${runDir}/repo`);
  assert.throws(() => scope(''), /PRACTICE_CUSTODIAN_REFUSED/);
});

test('INV-SEC-266 account factor verification grant binding login boot driver order and exactly five env names', async () => {
  const f = fixture();
  assert.equal(await run(f), 0);
  assert.deepEqual(f.events, ['account', 'factor', 'verify', 'grant', 'counts', 'grant-repeat', 'counts', 'login', 'ready', 'driver']);
  // No release image serves the factor-list route: the reference is the grant's bound binding.
  assert.equal(f.spawns[1].options.env.BP_PRACTICE_OPERATOR_FACTOR_REF, 'binding-1');
  const actual = Object.keys(f.spawns[1].options.env).filter(n => n !== 'PATH');
  const expected = ['EMAIL', 'PASSWORD', 'SUBJECT', 'FACTOR_REF', 'TOTP_KEY'].map(n => `BP_PRACTICE_OPERATOR_${n}`);
  assert.deepEqual(actual.sort(), expected.sort());
  assert.deepEqual(Object.keys(f.spawns[0].options.env), ['PATH']);
  assert.ok(Object.values(f.spawns[1].options.env).filter(v => v !== '/usr/bin').every(v => f.sensitive.includes(v)));
});

test('INV-SEC-266 invalid action and unavailable stack settings fail closed without effects', async () => {
  const f = fixture();
  assert.equal(await custodianRun(['not-an-action'], f.transport), 1);
  assert.equal(f.spawns.length, 0);
  await assert.rejects(createOperator({ http: () => assert.fail('no http allowed') }, {}, () => assert.fail('no grant allowed')), /PRACTICE_CUSTODIAN_REFUSED/);
});

test('INV-SEC-266 driver evidence forwards only the fixed served-request shapes without inputs', async () => {
  const f = fixture();
  const inner = f.transport.spawn;
  f.transport.spawn = async (cmd, argv, options) => {
    const r = await inner(cmd, argv, options);
    if (cmd === 'docker') return r;
    const password = options.env.BP_PRACTICE_OPERATOR_PASSWORD, subject = options.env.BP_PRACTICE_OPERATOR_SUBJECT;
    return { ...r, stdout: [
      'PRACTICE_HTTP method=POST path=/api/v1/release-authority/manifests/transitions status=200 code=none',
      'PRACTICE_HTTP method=GET path=/api/v1/auth/web-session/status?token=test-token-9 status=200 code=none',
      `PRACTICE_HTTP method=GET path=/api/v1/platform/grants/${subject} status=200 code=none`,
      `PRACTICE_HTTP method=POST path=/api/v1/auth/web-session/login status=401 code=${password}`,
      'Error: test-key-1',
      'PRACTICE_ONBOARDING setup=complete administrator_sign_in=verified',
    ].join('\n') };
  };
  assert.equal(await run(f), 0);
  const forwarded = f.outputs.filter(line => line.startsWith('PRACTICE_HTTP') || line.startsWith('PRACTICE_ONBOARDING'));
  assert.deepEqual(forwarded, [
    'PRACTICE_HTTP method=POST path=/api/v1/release-authority/manifests/transitions status=200 code=none',
    'PRACTICE_HTTP method=POST path=/api/v1/auth/web-session/login status=401 code=withheld',
    'PRACTICE_ONBOARDING setup=complete administrator_sign_in=verified',
  ]);
  assert.ok(f.outputs.every(line => safe(line, f) && !line.includes('test-token-9')));
  assert.deepEqual(evidenceLines('PRACTICE_DRIVER_PREFLIGHT inputs=present private_file_reads=none\nx', []),
    ['PRACTICE_DRIVER_PREFLIGHT inputs=present private_file_reads=none']);
});

test('INV-SEC-266 driver evidence withholds a code field that is not an error-code shape', () => {
  const line = code => `PRACTICE_HTTP method=POST path=/api/v1/auth/web-session/elevate status=200 code=${code}`;
  const long = `A${'B'.repeat(64)}`;
  assert.deepEqual(evidenceLines(['none', 'AUTH_MFA_REQUIRED', 'ANALYTICS.CONSENT.ABSENT', '482913', 'admitted',
    'Bearer.x', long, ''].map(line).join('\n'), []), [
    line('none'), line('AUTH_MFA_REQUIRED'), line('ANALYTICS.CONSENT.ABSENT'),
    line('withheld'), line('withheld'), line('withheld'), line('withheld'), line('withheld'),
  ]);
  assert.deepEqual(evidenceLines(line('SECRET_VALUE_7'), ['SECRET_VALUE_7']), []);
});

test('INV-SEC-266 every path the publication driver can request survives the served-request ledger (D5)', async () => {
  // Record the exact paths the real driver requests, with its own readable intent generator, and log them
  // the way the rehearsal client does. None may be dropped: the intent read-back GETs carry `sha256:<hex>`.
  const paths = [], states = new Map();
  let pending = false;
  const membership = JSON.stringify([{ school_id: 'school-1', tenant_id: 'tenant-1' }]);
  const digest = text => `sha256:${createHash('sha256').update(text).digest('hex')}`;
  const documents = {
    'publication-profile.signed.json': { body: { cohort: null } },
    'baseline-profile.json': { body: { cohort: null } },
    'artifact-manifest.json': { body: {} },
    'school-profile.signed.json': { body: { scope: { kind: 'SCHOOL', tenant_id: 'tenant-1', leaf_school_id: 'school-1' }, cohort: { cohort_id: 'school-1', revision: 1 } } },
    'school-cohort-change.signed.json': { body: { target_key: 'target-1', cohort_id: 'school-1', expected_revision: 0, new_revision: 1,
      membership_digest: digest(membership) } },
    'school-membership.json': membership,
  };
  const operator = { write: () => ({}), request: async (method, path, { body } = {}) => {
    assert.ok(pending);
    pending = false;
    paths.push([method, path]);
    if (method === 'GET') return { status: 200, json: { state: states.get(path.split('/').pop()) } };
    if (body?.intent_id) states.set(body.intent_id, body.to ?? (path.endsWith('admit-artifact') ? 'ADMITTED' : 'DISABLED'));
    if (path.endsWith('/provision')) return { status: 201, json: { tenant_id: 'tenant-1', organization_ids: ['school-1'] } };
    return { status: body.to ? 200 : 201, json: { state: body.to } };
  } };
  const driver = publicationDriver({ operator, actor: 'actor-1',
    document: name => typeof documents[name] === 'string' ? documents[name] : JSON.stringify(documents[name]),
    bind: async (kind, body) => kind === 'manifest-identity' ? { target_key: 'target-1', manifest_digest: 'd' } : { idempotency_key: body.intent_id, evidence_digest: 'e' },
    elevate: async () => { pending = true; } });
  await driver.admitArtifact();
  await driver.publication();
  await driver.provision({ intent_id: 'intent-1' });
  await driver.cohort({ tenant_id: 'tenant-1', organization_ids: ['school-1'] });
  assert.ok(paths.some(([m, p]) => m === 'GET' && /\/intents\/sha256:[0-9a-f]{64}$/.test(p)), 'driver reads intents back');
  const logged = paths.map(([m, p]) => `PRACTICE_HTTP method=${m} path=${p} status=200 code=none`);
  assert.deepEqual(evidenceLines(logged.join('\n'), []), logged);
  // Still refused: a query string, a fragment, an encoded byte, a colon outside a whole intent segment,
  // a short or upper-case digest, and an empty segment.
  const hex = 'a'.repeat(64);
  for (const path of [`/api/v1/release-authority/intents/sha256:${hex}?token=x`, `/api/v1/intents/sha256:${hex}#x`,
    '/api/v1/intents/a%3Ab', '/api/v1/intents/token:abc', `/api/v1/intents/sha256:${hex.slice(1)}`,
    `/api/v1/intents/sha256:${hex.toUpperCase()}`, `/api/v1/intents/x-sha256:${hex}`, '/api/v1//intents', '/api/v1/'])
    assert.deepEqual(evidenceLines(`PRACTICE_HTTP method=GET path=${path} status=200 code=none`, []), [], path);
});

test('runbook step 10: the custodian repeats the protected bootstrap and requires its generic refusal (D11)', async () => {
  const f = fixture();
  assert.equal(await run(f), 0);
  assert.equal(f.events.filter(e => e === 'grant').length, 1);
  assert.equal(f.events.filter(e => e === 'grant-repeat').length, 1);
  const at = f.outputs.indexOf('PRACTICE_CUSTODIAN_BOOTSTRAP_REPEAT status=1 code=HOSTED_BOOTSTRAP_REFUSED counts=unchanged');
  // Counts are read once before and once after the repeat, never only after it.
  assert.deepEqual(f.events.slice(f.events.indexOf('grant'), f.events.indexOf('login')), ['grant', 'counts', 'grant-repeat', 'counts']);
  assert.equal(at, f.outputs.indexOf('PRACTICE_CUSTODIAN_PREPARED account=created factor=verified grant=confirmed') + 1);
  assert.ok(f.outputs.every(line => safe(line, f)));
  // A repeat that grants, answers silently, adds any other line, or refuses yet changes a count
  // refuses before the driver; so does a first bootstrap whose grants/binding the counts do not show.
  for (const [repeat, missing] of [['grants'], ['silent'], ['other'], ['writes'], ['refuses', 'counts']]) {
    const bad = fixture({ repeat, missing });
    assert.equal(await run(bad), 1, `${repeat} ${missing}`);
    assert.equal(bad.events.includes('driver'), false);
    assert.deepEqual(bad.outputs, ['PRACTICE_CUSTODIAN_REFUSED']);
  }
  // The runbook and README expect exactly the line the custodian prints, and say how "unchanged" is proven.
  for (const doc of ['../../../docs/deployment/HOSTED_RUNBOOK.md', '../practice/README.md']) {
    const text = fs.readFileSync(new URL(doc, import.meta.url), 'utf8');
    assert.ok(text.includes('PRACTICE_CUSTODIAN_BOOTSTRAP_REPEAT status=1 code=HOSTED_BOOTSTRAP_REFUSED counts=unchanged'), doc);
  }
  // The in-stack wrapper forwards the CLI's refusal stream: without it the refusal is unobservable.
  const source = fs.readFileSync(new URL('../practice/custodian-run.mjs', import.meta.url), 'utf8');
  assert.match(source, /runHostedBootstrap\(argv,\{env,out,err:out,/);
});

test('INV-SEC-266 frozen grant source rewrite refuses when a target is not exactly once', async () => {
  const f = fixture();
  const read = f.transport.read;
  f.transport.read = path => {
    const text = read(path);
    return String(path).endsWith('bootstrap-hosted-operator.mjs') ? text.split('createRequire(import.meta.url)').join('createRequire(other)') : text;
  };
  assert.equal(await run(f), 1);
  assert.equal(f.spawns.length, 0);
  assert.deepEqual(f.outputs, ['PRACTICE_CUSTODIAN_REFUSED']);
});

test('INV-SEC-266 the runbook, the practice driver and its README pin one folder and one Compose project', () => {
  const read = (path) => fs.readFileSync(new URL(path, import.meta.url), 'utf8');
  const pinned = scope(read('../practice/rehearsal.mjs'));
  assert.match(pinned.run, /^\/Users\/[^/]+\/Projects\/BrightPath-runtime\/work\/bp-job-p-[a-z0-9-]+$/);
  assert.match(pinned.project, /^bp-job-p-[a-z0-9]+$/);
  const runbook = read('../../../docs/deployment/HOSTED_RUNBOOK.md');
  const appendix = runbook.slice(runbook.indexOf('## Appendix A.'));
  assert.ok(appendix.length > 1000, 'Appendix A is present');
  assert.deepEqual(
    [...appendix.matchAll(/^const project = '([^']+)';$/gm)].map((m) => m[1]),
    [pinned.project],
  );
  assert.ok(appendix.includes(`basename(run) !== '${pinned.run.split('/').pop()}'`), 'Appendix A basename pin');
  assert.ok(appendix.includes(`'${pinned.run}'`), 'Appendix A folder pin');
  assert.ok(runbook.includes(`export RUN=${pinned.run}\n`), 'step 2 allocates the pinned folder');
  assert.ok(runbook.includes(`REHEARSAL_INITIALIZED project=${pinned.project} `), 'step 2 expected line');
  const readme = read('../practice/README.md');
  const folders = [...readme.matchAll(/^\s+cd (\S+)\/repo$/gm)].map((m) => m[1]);
  const projects = [...readme.matchAll(/--project-name (\S+)/g)].map((m) => m[1]);
  assert.ok(folders.length > 0 && projects.length > 0, 'README names the pinned stack');
  assert.deepEqual([...new Set(folders)], [pinned.run]);
  assert.deepEqual([...new Set(projects)], [pinned.project]);
  for (const text of [runbook, readme]) assert.doesNotMatch(text, /\/Users\/milto\//, 'no pre-rename home path');
});
