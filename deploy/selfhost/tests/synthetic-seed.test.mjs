// Contract and behaviour checks for the synthetic seed (deploy/selfhost/seed.sh and seed/synthetic-seed.sql).
// The behaviour checks run seed.sh against a stub `docker`, which records argv and stdin and starts no
// container. They prove the passwords reach psql on stdin only, never on argv or in the output, and that a
// failed run writes no credentials file.
//   node --test deploy/selfhost/tests/synthetic-seed.test.mjs
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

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
# Test stub for docker. Records argv, answers the readiness probe, and captures psql's stdin. Starts nothing.
printf '%s\\n' "$*" >> "$STUB_LOG"
case " $* " in *" -c "*) echo t; exit 0 ;; esac
cat > "$STUB_STDIN"
if [ "\${STUB_PSQL_FAIL:-0}" = 1 ]; then
  pw="$(grep seed_pw_approver "$STUB_STDIN" | cut -d"'" -f2)"
  echo "psql:<stdin>:3: ERROR:  simulated failure" >&2
  echo "LINE 1: SELECT extensions.crypt('$pw', extensions.gen_salt('bf'))" >&2
  exit 1
fi
exit 0
`;

function runSeed({ psqlFail = false, dir }) {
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
