// Contract and behaviour checks for the synthetic seed (deploy/selfhost/seed.sh and seed/synthetic-seed.sql).
// The behaviour checks run seed.sh against a stub `docker`, which records argv and stdin and starts no
// container. They prove the passwords reach psql on stdin only, never on argv or in the output, and that a
// failed run writes no credentials file.
//   node --test deploy/selfhost/tests/synthetic-seed.test.mjs
import { mkdtempSync } from '../../../scripts/test-temp-root.mjs';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { backendEnvironment, ceremonyReaderEnvNames, POSITIVE_INT } from './ceremony-reader-env.mjs';

const SELFHOST = join(dirname(fileURLToPath(import.meta.url)), '..');
const SEED_SH = join(SELFHOST, 'seed.sh');
const SEED_SQL = join(SELFHOST, 'seed', 'synthetic-seed.sql');
const seedSh = () => readFileSync(SEED_SH, 'utf8');
const seedSql = () => readFileSync(SEED_SQL, 'utf8');
const ACCOUNTS = ['OPERATOR', 'ADMIN', 'TEACHER', 'PREPARER', 'APPROVER'];

// ---- static contract ------------------------------------------------------

test('seed SQL builds the V1 shape: one school, three classes, 63 learners, guardian records, a published fee version', () => {
  const sql = seedSql();
  assert.match(sql, /generate_series\(1, 60\) AS s\(n\)/);
  assert.match(sql, /VALUES \(1, 'A'\), \(2, 'B'\), \(3, 'C'\)/);
  assert.match(sql, /'published', 1, 1,/);
  assert.match(sql, /guardian records=% want 60/);
  assert.match(sql, /user_id IS NULL/);
});

test('three extra learners SYN-0061/62/63 are on school records but have no enrolment rows', () => {
  const sql = seedSql();
  for (const n of ['0061', '0062', '0063']) {
    assert.ok(sql.includes(`'SYN-${n}'`), `missing admission number SYN-${n}`);
  }
  // The unenrolled students share the kind-7 learner uuid space with the 60 enrolled learners.
  for (const kind of ['bp_uuid(7, 61)', 'bp_uuid(7, 62)', 'bp_uuid(7, 63)']) {
    assert.ok(sql.includes(kind), `missing learner id ${kind}`);
  }
  // Enrolments still cover exactly the generate_series(1, 60) learners: the three new ids never reach
  // the enrolment insert, so the roster batch screen (which enrols learners already on school records)
  // has exactly three saveable learners.
  const enrolmentInsert = sql.split('INSERT INTO public.student_enrollments')[1].split(';')[0];
  assert.ok(enrolmentInsert.includes('generate_series(1, 60)'));
  for (const n of ['61', '62', '63']) {
    assert.ok(!enrolmentInsert.includes(`bp_uuid(7, ${n})`), `SYN-00${n} must not be enrolled`);
  }
  // The closing check counts 63 students on records but still 60 enrolled.
  assert.ok(sql.includes('students=% want 63'));
  assert.ok(sql.includes('enrolments=% want 60'));
});

test('the synthetic tenant has an active zero-cost subscription, so SubscriptionGuard admits its staff', () => {
  const sql = seedSql();
  // SubscriptionGuard reads tenant_subscription; tenants.subscription_status alone answers 402 to every request.
  assert.match(sql, /INSERT INTO public\.plan_catalog [^;]*'synthetic-staging-zero-cost'[^;]*, 0, true\)/);
  assert.match(sql, /INSERT INTO public\.tenant_subscription [^;]*'active', now\(\), now\(\) \+ interval '1 month'/);
  assert.match(sql, /active zero-cost subscription=% want 1/);
});

test('one account per V1 role, using the labels the backend role gates read', () => {
  const sql = seedSql();
  for (const label of ['platform_admin', 'admin', 'teacher', 'finance', 'bursar']) {
    assert.match(sql, new RegExp(`'${label}'`), `missing role label ${label}`);
  }
});

test('no literal password in the SQL: crypt() reads only the psql variables sent on stdin', () => {
  const sql = seedSql();
  assert.doesNotMatch(sql, /crypt\(\s*'/);
  for (const name of ['operator', 'admin', 'teacher', 'preparer', 'approver']) {
    assert.match(sql, new RegExp(`:'seed_pw_${name}'`));
  }
});

test('every synthetic address uses a reserved example domain', () => {
  const addresses = [...`${seedSql()}\n${seedSh()}`.matchAll(/[a-z0-9._-]+@([a-z0-9.-]+)/gi)];
  assert.ok(addresses.length > 0);
  for (const [address, domain] of addresses) {
    assert.equal(domain, 'example.org', `non-reserved domain in ${address}`);
  }
});

test('the published fee version carries every field the publish constraint requires', () => {
  const sql = seedSql();
  for (const field of ['version_no', 'published_by', 'published_at', 'currency', 'due_rule', 'discount_precedence', 'fee_structure_ids', 'lines']) {
    assert.match(sql, new RegExp(field));
  }
  assert.match(sql, /ON CONFLICT \(id\) DO NOTHING/, 'published rows are immutable, so the insert must not update');
});

test('the seed adds one term and two draft assessments per class and subject for the gradebook', () => {
  const sql = seedSql();
  assert.match(sql, /INSERT INTO public\.terms/);
  assert.match(sql, /INSERT INTO public\.subjects/);
  assert.match(sql, /INSERT INTO public\.class_subjects/);
  assert.match(sql, /INSERT INTO public\.assessments/);
  // 3 classes x 3 subjects x 2 assessments = 18 deterministic draft rows.
  assert.match(sql, /CROSS JOIN \(VALUES \(1\), \(2\)\) AS a\(k\)/);
  assert.match(sql, /CASE WHEN a\.k = 1 THEN 'cat' ELSE 'exam' END/);
  assert.match(sql, /false, 'draft', 'draft'/);
  // The seeded teacher owns every class-subject assignment, so the gradebook resolves their scope.
  assert.match(sql, /pg_temp\.bp_uuid\(13, 3\)/);
});

test('assessments reference only classes that have enrolled sections', () => {
  const sql = seedSql();
  const assessmentInsert = sql.split('INSERT INTO public.assessments')[1].split('ON CONFLICT')[0];
  // Class ids come from the same three enrolled classes (bp_uuid(5, 1..3)), never a hard-coded
  // class id that has no enrolled students.
  assert.match(assessmentInsert, /pg_temp\.bp_uuid\(5, c\.n\)/);
  assert.ok(assessmentInsert.includes("(VALUES (1, 'A'), (2, 'B'), (3, 'C'))"));
  // The enrolment insert covers sections 1..3 (generate_series 1..60 grouped by 20), so every
  // class referenced above has enrolled students.
  const enrolmentInsert = sql.split('INSERT INTO public.student_enrollments')[1].split(';')[0];
  assert.match(enrolmentInsert, /generate_series\(1, 60\)/);
  assert.match(enrolmentInsert, /bp_uuid\(6, \(\(s\.n - 1\) \/ 20\) \+ 1\)/);
});

test('every assessment row carries the tenant and school organization ids', () => {
  const sql = seedSql();
  const assessmentInsert = sql.split('INSERT INTO public.assessments')[1].split('ON CONFLICT')[0];
  assert.ok(assessmentInsert.includes('tenant_id'), 'assessments insert must name tenant_id');
  assert.match(assessmentInsert, /pg_temp\.bp_uuid\(1, 1\)/);
  assert.match(assessmentInsert, /pg_temp\.bp_uuid\(2, 1\)/);
});

test('the closing checks run inside one transaction that aborts on any count mismatch', () => {
  const sql = seedSql();
  assert.match(sql, /^BEGIN;/m);
  assert.match(sql, /^COMMIT;/m);
  assert.match(sql, /RAISE EXCEPTION 'seed check/);
});

test('migrate.sh applies each migration under the hosted Supabase search_path', () => {
  const migrate = readFileSync(join(SELFHOST, 'migrate.sh'), 'utf8');
  assert.ok(
    migrate.includes('SET search_path TO \\"\\$user\\", public, extensions;'),
    'migrate.sh must pin search_path to the hosted default',
  );
});

test('the database init prerequisite sorts before the vendored roles.sql that needs it', () => {
  const compose = readFileSync(join(SELFHOST, 'docker-compose.yml'), 'utf8');
  const prereq = compose.match(/init-scripts\/(99-[^:\s]*bp-selfhost\.sql)/);
  const roles = compose.match(/init-scripts\/(99-roles\.sql)/);
  assert.ok(prereq, 'compose must mount the BrightPath init prerequisite');
  assert.ok(roles, 'compose must still mount the vendored roles.sql');
  assert.ok(prereq[1] < roles[1], `${prereq[1]} must sort before ${roles[1]}`);
});

test('the local credentials file and its temp files are git-ignored', () => {
  for (const path of ['seed-credentials.local.env', '.seed-credentials.abc123', '.seed-errors.abc123']) {
    const result = spawnSync('git', ['check-ignore', '-q', join(SELFHOST, path)], { encoding: 'utf8' });
    assert.equal(result.status, 0, `${path} is not ignored by git`);
  }
});

test('seed.sh never echoes or logs a password variable, and never enables tracing', () => {
  const script = seedSh();
  assert.doesNotMatch(script, /set -x/);
  const lines = script.split('\n').filter((line) => /pw_|PASSWORD/.test(line) && !/^\s*#/.test(line));
  assert.ok(lines.length > 0);
  for (const line of lines) {
    assert.doesNotMatch(line, /\blog\b|\becho\b|>&2|\bcat\b/, `password line may print: ${line.trim()}`);
  }
});

// ---- behaviour (stub docker) ----------------------------------------------

const STUB_DOCKER = `#!/usr/bin/env bash
# Test stub for docker. Records argv, answers the readiness probe, the operator bootstrap lookups and the
# backend runtime probe, and captures psql stdin. Starts nothing.
printf '%s\\n' "$*" >> "$STUB_LOG"
n="$STUB_NODE_ENV"; [ -n "$n" ] || n=development
case " $* " in
  *" compose ps -q db "*) echo stub-db; exit 0 ;;
  *" printenv NODE_ENV "*) [ "$n" = __down__ ] && exit 1; [ "$n" = __empty__ ] && n=; echo "$n"; exit 0 ;;
  *" -c "*scope_kind*) g="$STUB_PLATFORM_GRANTS"; [ -n "$g" ] || g=0; echo "$g"; exit 0 ;;
  *" -c "*synthetic.operator@example.org*) o="$STUB_OPERATOR_ID"; [ -n "$o" ] || o=5e1f000d-0000-4000-8000-000000000001; echo "$o"; exit 0 ;;
  *" -c "*) echo t; exit 0 ;;
  *psql*) cat > "$STUB_STDIN" ;;
esac
if [ "\${STUB_PSQL_FAIL:-0}" = 1 ]; then
  pw="$(grep seed_pw_approver "$STUB_STDIN" | cut -d"'" -f2)"
  echo "psql:<stdin>:3: ERROR:  simulated failure" >&2
  echo "LINE 1: SELECT extensions.crypt('$pw', extensions.gen_salt('bf'))" >&2
  exit 1
fi
if [ "$STUB_BOOTSTRAP_FAIL" = 1 ]; then
  case " $* " in *bootstrap-platform-operator.js*) echo "refused: a live platform operator already exists" >&2; exit 1 ;; esac
fi
exit 0
`;

function runSeed({ psqlFail = false, dir, env: extra = {} }) {
  const bin = join(dir, 'bin');
  mkdirSync(bin, { recursive: true });
  const stub = join(bin, 'docker');
  writeFileSync(stub, STUB_DOCKER);
  chmodSync(stub, 0o755);
  const creds = join(dir, 'creds', 'seed-credentials.local.env');
  const env = {
    PATH: `${bin}:${process.env.PATH}`,
    HOME: dir,
    BP_SEED_CREDENTIALS: creds,
    STUB_LOG: join(dir, 'argv.log'),
    STUB_STDIN: join(dir, 'stdin.log'),
    STUB_PSQL_FAIL: psqlFail ? '1' : '0',
    ...extra,
  };
  const result = spawnSync('bash', [SEED_SH], { env, input: '', encoding: 'utf8' });
  return {
    status: result.status,
    output: `${result.stdout}${result.stderr}`,
    argv: existsSync(env.STUB_LOG) ? readFileSync(env.STUB_LOG, 'utf8') : '',
    stdin: existsSync(env.STUB_STDIN) ? readFileSync(env.STUB_STDIN, 'utf8') : '',
    creds,
    credsDir: join(dir, 'creds'),
  };
}

const workDir = () => mkdtempSync(join(process.env.RUNNER_TEMP || process.env.TMPDIR || tmpdir(), 'bp-seed-test.'));

function readCreds(path) {
  const values = {};
  for (const line of readFileSync(path, 'utf8').split('\n')) {
    if (!line || line.startsWith('#') || !line.includes('=')) continue;
    const [key, ...rest] = line.split('=');
    values[key] = rest.join('=');
  }
  return values;
}

test('seed run: passwords go to psql on stdin only, never to argv or output, and the file is mode 0600', () => {
  const run = runSeed({ dir: workDir() });
  assert.equal(run.status, 0, run.output);
  const creds = readCreds(run.creds);
  for (const account of ACCOUNTS) {
    const password = creds[`SYNTH_${account}_PASSWORD`];
    assert.ok(password && password.length >= 12, `no password for ${account}`);
    assert.ok(!run.output.includes(password), `${account} password printed`);
    assert.ok(!run.argv.includes(password), `${account} password on argv`);
    assert.ok(run.stdin.includes(`\\set seed_pw_${account.toLowerCase()} '${password}'`), `${account} not sent on stdin`);
  }
  assert.match(run.stdin, /^BEGIN;/m);
  assert.match(run.stdin, /^COMMIT;/m);
  assert.equal(statSync(run.creds).mode & 0o777, 0o600);
  for (const account of ACCOUNTS) {
    assert.match(creds[`SYNTH_${account}_EMAIL`], /@example\.org$/);
  }
  assert.deepEqual(
    readdirSync(run.credsDir).filter((name) => name.startsWith('.seed-')),
    [],
    'temp files left behind',
  );
});

test('a rerun rotates the passwords in the same file and still succeeds', () => {
  const dir = workDir();
  const first = runSeed({ dir });
  assert.equal(first.status, 0, first.output);
  const firstAdmin = readCreds(first.creds).SYNTH_ADMIN_PASSWORD;
  const second = runSeed({ dir });
  assert.equal(second.status, 0, second.output);
  assert.notEqual(readCreds(second.creds).SYNTH_ADMIN_PASSWORD, firstAdmin);
});

test('a failed seed prints no password, writes no credentials, and leaves no temp files', () => {
  const run = runSeed({ psqlFail: true, dir: workDir() });
  assert.notEqual(run.status, 0);
  assert.match(run.output, /ERROR:\s+simulated failure/);
  assert.match(run.output, /seed failed; the transaction was rolled back/);
  const sent = [...run.stdin.matchAll(/seed_pw_\w+ '([0-9a-f]+)'/g)].map((m) => m[1]);
  assert.equal(sent.length, 5);
  for (const password of sent) {
    assert.ok(!run.output.includes(password), 'a password reached the output on failure');
  }
  assert.equal(existsSync(run.creds), false, 'credentials written after a failed seed');
  assert.deepEqual(
    readdirSync(run.credsDir).filter((name) => name.startsWith('.seed-')),
    [],
    'temp files left behind after failure',
  );
});


// ---- operator grant bootstrap (seed.sh step 3) ----------------------------

test('seed.sh bootstraps the platform grant through the product CLI inside the backend, never by SQL', () => {
  const script = seedSh();
  assert.match(script, /node dist\/cli\/bootstrap-platform-operator\.js --principal "\$operator_id"/);
  assert.match(script, /BRIGHTPATH_ALLOW_BOOTSTRAP_HOST=db/);
  assert.match(script, /--i-understand-local-only/);
  // The id comes from the seeded account row, so the script never hard-codes an identifier.
  assert.match(script, /synthetic\.operator@example\.org/);
  // Grants come only from product paths: no seed file inserts into access_grants.
  assert.doesNotMatch(`${script}\n${seedSql()}`, /INSERT INTO public\.access_grants/i);
});

test('a seed run runs the product CLI inside the backend container with the seeded operator id', () => {
  const run = runSeed({ dir: workDir() });
  assert.equal(run.status, 0, run.output);
  const line = run.argv.split('\n').find((l) => l.includes('bootstrap-platform-operator.js'));
  assert.ok(line, 'the product CLI was not run');
  assert.match(line, /^compose exec -T backend env BRIGHTPATH_ALLOW_BOOTSTRAP_HOST=db node /);
  assert.match(line, /--principal 5e1f000d-0000-4000-8000-000000000001/);
  assert.match(line, /--i-understand-local-only/);
  assert.match(run.output, /platform operator grant bootstrapped for 5e1f000d-/);
});

test('a rerun with the live platform grant already present neither fails nor calls the CLI again', () => {
  const run = runSeed({ dir: workDir(), env: { STUB_PLATFORM_GRANTS: '1' } });
  assert.equal(run.status, 0, run.output);
  assert.ok(
    !run.argv.includes('bootstrap-platform-operator.js'),
    'the CLI ran although a live platform grant exists',
  );
  assert.match(run.output, /the seeded operator already holds a live PLATFORM grant \(1\)/);
});

test('a release-restricted (production-mode) backend skips the grant with a warning instead of failing', () => {
  const run = runSeed({ dir: workDir(), env: { STUB_NODE_ENV: 'production' } });
  assert.equal(run.status, 0, run.output);
  assert.ok(!run.argv.includes('bootstrap-platform-operator.js'), 'the CLI ran in a production runtime');
  assert.match(run.output, /operator grant not bootstrapped: the backend runs NODE_ENV='production'/);
});

test('a refused bootstrap fails the run but keeps the rotated credentials', () => {
  const run = runSeed({ dir: workDir(), env: { STUB_BOOTSTRAP_FAIL: '1' } });
  assert.notEqual(run.status, 0);
  assert.match(run.output, /refused: a live platform operator already exists/);
  assert.match(run.output, /the operator bootstrap was refused or failed/);
  assert.equal(existsSync(run.creds), true, 'rotated passwords were lost when the bootstrap failed');
  assert.equal(statSync(run.creds).mode & 0o777, 0o600);
  assert.match(run.output, /credentials were saved to/);
});

// ---- provisional schema variant (feature 24 VR-2, ledger BM-092) -----------

const VARIANT_FLAG = '\\set seed_provisional_variant 1';

test('VR-2 the variant flag reaches psql only for a backend that answers development or test', () => {
  for (const runtime of ['development', 'test']) {
    const run = runSeed({ dir: workDir(), env: { STUB_NODE_ENV: runtime } });
    assert.equal(run.status, 0, run.output);
    assert.ok(run.stdin.split('\n').includes(VARIANT_FLAG), `${runtime}: flag not sent`);
    assert.ok(run.stdin.indexOf(VARIANT_FLAG) < run.stdin.indexOf('BEGIN;'));
    assert.doesNotMatch(run.output, /provisional schema variant not seeded/);
  }
});

test('VR-2 an absent, unknown or unreachable backend runtime sends no variant flag', () => {
  for (const runtime of ['production', 'staging', 'Development', 'test ', '__empty__', '__down__']) {
    const run = runSeed({ dir: workDir(), env: { STUB_NODE_ENV: runtime } });
    assert.match(run.stdin, /^BEGIN;/m, `${runtime}: the seed did not run`);
    assert.ok(!run.stdin.split('\n').includes(VARIANT_FLAG), `${runtime}: flag sent`);
    assert.match(run.output, /provisional schema variant not seeded/);
  }
});

test('VR-2 the only write of the variant is the guarded insert, and no migration writes it', () => {
  const sql = seedSql();
  const guarded = sql.split('\\if :{?seed_provisional_variant}')[1].split('\\endif')[0];
  assert.equal(sql.match(/INSERT INTO public\.institution_schema_variants/g).length, 1);
  assert.match(guarded, /INSERT INTO public\.institution_schema_variants/);
  assert.match(guarded, /'curriculum', 'SCHOOL-DEFINED', 'School-defined structure', '1', ARRAY\['school'\]/);
  assert.match(guarded, /ledger BM-092, owner confirms before main/);
  assert.match(guarded, /ON CONFLICT \(kind, code, version\) DO NOTHING/);
  const migrations = join(SELFHOST, '..', '..', 'supabase', 'migrations');
  for (const file of readdirSync(migrations).filter((name) => name.endsWith('.sql'))) {
    assert.doesNotMatch(readFileSync(join(migrations, file), 'utf8'), /SCHOOL-DEFINED/, file);
  }
});

// ---- staging env generators ----------------------------------------------

const runScript = (script, args, cwd) =>
  spawnSync('bash', [script, ...args], { cwd, encoding: 'utf8', env: { PATH: process.env.PATH } });

test('gen-staging-bff-env.sh turns the BFF ceremony routes on with the session switch', () => {
  const dir = workDir();
  copyFileSync(join(SELFHOST, 'staging', 'gen-staging-bff-env.sh'), join(dir, 'gen-staging-bff-env.sh'));
  const result = runScript(join(dir, 'gen-staging-bff-env.sh'), [], dir);
  assert.equal(result.status, 0, `${result.stdout}${result.stderr}`);
  const env = readFileSync(join(dir, 'bff.env'), 'utf8');
  assert.match(env, /^BFF_WEB_SESSION_ENABLED=true$/m);
  // Without the ceremony flag every /auth/web-session/mfa/* route is unregistered (404), so a seeded admin can
  // never enrol MFA and never reach a role-grant step.
  assert.match(env, /^BFF_CEREMONIES_ENABLED=true$/m);
  assert.equal(statSync(join(dir, 'bff.env')).mode & 0o777, 0o600);
});

/** The variables gen-staging-bff-env.sh writes, generated in a fresh directory. */
function generatedStagingBffEnv() {
  const dir = workDir();
  copyFileSync(join(SELFHOST, 'staging', 'gen-staging-bff-env.sh'), join(dir, 'gen-staging-bff-env.sh'));
  const result = runScript(join(dir, 'gen-staging-bff-env.sh'), [], dir);
  assert.equal(result.status, 0, `${result.stdout}${result.stderr}`);
  return new Map(
    readFileSync(join(dir, 'bff.env'), 'utf8')
      .split('\n')
      .map((l) => /^([A-Z][A-Z0-9_]*)=(.*)$/.exec(l))
      .filter(Boolean)
      .map((m) => [m[1], m[2]]),
  );
}

test('gen-staging-bff-env.sh writes every setting the BFF ceremony reader requires (FR-013)', () => {
  // The names come from the reader's exported WEB_CEREMONY_ENV map (ceremony-reader-env.mjs), so a
  // setting added to the reader fails here until the generator writes it. Absent, the reader fails
  // closed: BFF_RECOVERY_LINK_SECONDS missing made every password recovery refuse (2026-11-28).
  const required = ceremonyReaderEnvNames();
  const env = generatedStagingBffEnv();
  const missing = required.filter((n) => !env.has(n));
  assert.deepEqual(missing, [], `absent from the generated bff.env: ${missing.join(', ')}`);
  const malformed = required.filter((n) => !POSITIVE_INT.test(env.get(n)));
  assert.deepEqual(malformed, [], `not a positive integer in the generated bff.env: ${malformed.join(', ')}`);
});

test('the staging overlay resets every generated setting the base compose passes, so bff.env supplies it', () => {
  // A value-less `NAME:` in docker-compose.yml outranks env_file: with no NAME in the shell or .env
  // it leaves NAME unset in the container although ./staging/bff.env sets it. `NAME: !reset null` in
  // docker-compose.staging.yml removes the base entry, so the env_file value reaches the backend.
  const generated = generatedStagingBffEnv();
  const base = backendEnvironment('docker-compose.yml');
  const staging = backendEnvironment('docker-compose.staging.yml');
  const shadowed = [...generated.keys()].filter((n) => base.has(n) && staging.get(n) !== '!reset null');
  assert.deepEqual(shadowed, [], `bff.env values shadowed by docker-compose.yml: ${shadowed.join(', ')}`);
  const uncovered = ceremonyReaderEnvNames().filter((n) => !(generated.has(n) && base.has(n)));
  assert.deepEqual(uncovered, [], `ceremony settings this check does not reach: ${uncovered.join(', ')}`);
});

/**
 * The names the subject-reference reader requires, taken from its own exported map
 * (`export const BFF_SUBJECT_REFERENCE_ENV = { ... }` in backend/src/auth/bff-subject-reference.helper.ts), never
 * restated here, so a name the reader adds or renames reaches this check.
 */
function subjectReferenceNames(
  source = readFileSync(join(SELFHOST, '..', '..', 'backend', 'src', 'auth', 'bff-subject-reference.helper.ts'), 'utf8'),
) {
  const block = /export const BFF_SUBJECT_REFERENCE_ENV = \{([^}]*)\}/.exec(source);
  assert.ok(block, 'bff-subject-reference.helper.ts no longer exports BFF_SUBJECT_REFERENCE_ENV');
  return [...block[1].matchAll(/:\s*'([A-Z][A-Z0-9_]+)'/g)].map((m) => m[1]);
}

test('gen-staging-bff-env.sh writes every subject-reference name the backend reader requires, generated at run time', () => {
  // ADR-007 §7: without the key every sign-in and refresh answers 503, so a staging bff.env that lacks it is a
  // stack whose portal cannot sign in (a fail-closed reader with a setting nobody generates).
  const names = subjectReferenceNames();
  assert.ok(names.length >= 1, 'the scan found no name (a vacuous scan cannot pass)');
  const generate = () => {
    const dir = workDir();
    copyFileSync(join(SELFHOST, 'staging', 'gen-staging-bff-env.sh'), join(dir, 'gen-staging-bff-env.sh'));
    const result = runScript(join(dir, 'gen-staging-bff-env.sh'), [], dir);
    assert.equal(result.status, 0, `${result.stdout}${result.stderr}`);
    // The value goes only to the file: nothing printed but the path.
    assert.doesNotMatch(`${result.stdout}${result.stderr}`, /BFF_SUBJECT_REFERENCE_KEY/);
    return readFileSync(join(dir, 'bff.env'), 'utf8');
  };
  const first = generate();
  const second = generate();
  const sessionKeys = new Set([...first.matchAll(/^BFF_(?:HANDLE|ENCRYPTION)_KEY_\w+=(.*)$/gm)].map((m) => m[1]));
  for (const name of names) {
    const value = new RegExp(`^${name}=([A-Za-z0-9_-]+)$`, 'm').exec(first)?.[1];
    assert.ok(value, `bff.env does not set ${name}`);
    // At least 32 bytes, unpadded base64url: the floor the reader refuses below.
    assert.ok(Buffer.from(value, 'base64url').length >= 32, `${name} is shorter than 32 bytes`);
    assert.equal(Buffer.from(value, 'base64url').toString('base64url'), value, `${name} is not canonical base64url`);
    assert.equal(sessionKeys.has(value), false, `${name} reuses a session key`);
    const again = new RegExp(`^${name}=(.*)$`, 'm').exec(second)?.[1];
    assert.notEqual(again, value, `${name} is a fixed value, not generated per run`);
  }
});

test('the subject-reference key reaches the staging backend through env_file only, never a value-less compose entry', () => {
  // docker-compose.yml passes declared settings value-less (INV-VERIFY-095); such an entry overrides the env_file
  // value, so listing the key there would blank it on the staging stack.
  const compose = readFileSync(join(SELFHOST, 'docker-compose.yml'), 'utf8');
  const staging = readFileSync(join(SELFHOST, 'docker-compose.staging.yml'), 'utf8');
  assert.match(staging, /env_file:\s*\n\s*- \.\/staging\/bff\.env/);
  for (const name of subjectReferenceNames()) {
    assert.doesNotMatch(compose, new RegExp(`^\\s+${name}:`, 'm'), `docker-compose.yml would blank ${name}`);
    assert.doesNotMatch(staging, new RegExp(`^\\s+${name}:`, 'm'), `docker-compose.staging.yml would override ${name}`);
  }
});

test('generate-secrets.sh names the owner retention values and invents none of them', () => {
  const dir = workDir();
  copyFileSync(join(SELFHOST, 'generate-secrets.sh'), join(dir, 'generate-secrets.sh'));
  copyFileSync(join(SELFHOST, '.env.example'), join(dir, '.env.example'));
  const target = join(dir, '.env');
  const result = runScript(join(dir, 'generate-secrets.sh'), [target], dir);
  assert.equal(result.status, 0, `${result.stdout}${result.stderr}`);
  for (const key of ['BP_API_REPLAY_RETENTION_MS', 'TRANSCRIPT_RETENTION_MS', 'TRANSCRIPT_RETRIEVAL_TTL_MS']) {
    assert.ok(result.stdout.includes(key), `${key} is not reported as an owner value`);
  }
  // They have no default in backend/src, so no value is written: the .env leaves them unset rather than guessing.
  assert.doesNotMatch(readFileSync(target, 'utf8'), /^(BP_API_REPLAY_RETENTION_MS|TRANSCRIPT_\w+)=/m);
});

test('the academic calendar is relative to the seed day, so today is inside the current year and term', () => {
  // The attendance and grade journeys act on today and the product refuses future session dates; a fixed calendar
  // that has not started leaves every roster empty (measured on local staging 2026-11-23 with a 2027 calendar).
  const sql = seedSql();
  assert.doesNotMatch(sql, /date '20\d\d-\d\d-\d\d'\s*,\s*date '20\d\d-\d\d-\d\d',\s*true\)/);
  assert.match(sql, /'Synthetic Academic Year',\s*pg_temp\.bp_day\(-60\), pg_temp\.bp_day\(260\), true/);
  assert.match(sql, /'Synthetic Term 1', 1, pg_temp\.bp_day\(-60\), pg_temp\.bp_day\(60\), true\)/);
  assert.match(sql, /'enrolled', pg_temp\.bp_day\(-60\)/);
  // A rerun refreshes the calendar instead of keeping a stale one.
  assert.match(
    sql,
    /pg_temp\.bp_day\(260\), true, 'active'\)\s*ON CONFLICT \(id\) DO UPDATE SET name = EXCLUDED\.name, start_date = EXCLUDED\.start_date, end_date = EXCLUDED\.end_date/,
  );
  assert.match(
    sql,
    /pg_temp\.bp_day\(60\), true\)\s*ON CONFLICT \(id\) DO UPDATE SET name = EXCLUDED\.name, start_date = EXCLUDED\.start_date, end_date = EXCLUDED\.end_date/,
  );
  assert.doesNotMatch(sql, /'2027-|date '2027-/);
});

test('a rerun keeps the e2e principals keys it does not own and rotates only its own five passwords', () => {
  // Measured on local staging 2026-11-23: a rerun replaced the whole file, dropping the SYNTH_STEPUP_* and TOTP keys
  // that seed/e2e-principals.mjs appends, so every two-step journey lost its principal.
  const dir = workDir();
  const first = runSeed({ dir });
  assert.equal(first.status, 0, first.output);
  const foreign = [
    '# E2E principals (seed/e2e-principals.mjs); never commit or share.',
    'SYNTH_ADMIN_TOTP_SECRET=JBSWY3DPEHPK3PXP',
    'SYNTH_STEPUP_EMAIL=synthetic.stepup@example.org',
    'SYNTH_STEPUP_PASSWORD=stepup-fixture-value',
  ];
  writeFileSync(first.creds, `${readFileSync(first.creds, 'utf8')}${foreign.join('\n')}\n`, { mode: 0o600 });
  const before = readCreds(first.creds);
  const second = runSeed({ dir });
  assert.equal(second.status, 0, second.output);
  const after = readCreds(second.creds);
  assert.equal(after.SYNTH_ADMIN_TOTP_SECRET, 'JBSWY3DPEHPK3PXP');
  assert.equal(after.SYNTH_STEPUP_EMAIL, 'synthetic.stepup@example.org');
  assert.equal(after.SYNTH_STEPUP_PASSWORD, 'stepup-fixture-value');
  assert.notEqual(after.SYNTH_ADMIN_PASSWORD, before.SYNTH_ADMIN_PASSWORD, 'its own password rotates');
  const text = readFileSync(second.creds, 'utf8');
  assert.equal(text.split('\n').filter((l) => l.startsWith('SYNTH_ADMIN_PASSWORD=')).length, 1, 'no duplicated own key');
  assert.equal(text.split('\n').filter((l) => l.startsWith('# Synthetic test accounts')).length, 1, 'no duplicated header');
  assert.equal(statSync(second.creds).mode & 0o777, 0o600);
});
