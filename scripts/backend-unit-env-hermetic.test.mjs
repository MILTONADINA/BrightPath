// Spec clause: INV-VERIFY-081 (backend unit specs are hermetic against the ambient application env).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const WORKFLOW = join(root, '.github', 'workflows', 'backend-deploy.yml');
const STEP_NAME = 'Run unit tests with coverage';
const STEP_RE = /^\s*-\s+name:\s*Run unit tests with coverage\s*$/;
// The ONLY env names the backend unit step may set (INV-VERIFY-081). An allowlist,
// not a denylist: any other name (a new secret, a VITE_/MARKETING_ URL, NODE_ENV)
// is treated as application env, so a new variable cannot slip past the guard.
const ALLOWED_UNIT_ENV = new Set(['NODE_OPTIONS', 'TZ', 'CI', 'FORCE_COLOR']);

const indentOf = (line) => line.match(/^ */)[0].length;
const isBlankOrComment = (line) => line.trim() === '' || line.trim().startsWith('#');

// Returns the env variable names of the unit-test step. Fails closed: a missing or
// duplicated step, or an env form this parser cannot read, throws instead of passing.
export function unitStepEnvNames(yaml) {
  const lines = yaml.split(/\r?\n/);
  const starts = lines.flatMap((line, i) => (STEP_RE.test(line) ? [i] : []));
  if (starts.length !== 1) {
    throw new Error(`expected exactly one "${STEP_NAME}" step, found ${starts.length}`);
  }
  const start = starts[0];
  const dashIndent = indentOf(lines[start]);
  const keyIndent = lines[start].indexOf('name:');
  let end = lines.length;
  for (let i = start + 1; i < lines.length; i += 1) {
    if (!isBlankOrComment(lines[i]) && indentOf(lines[i]) <= dashIndent && /^\s*-\s/.test(lines[i])) {
      end = i;
      break;
    }
  }
  const names = [];
  for (let i = start + 1; i < end; i += 1) {
    const line = lines[i];
    if (isBlankOrComment(line) || indentOf(line) !== keyIndent) continue;
    const envHeader = line.match(/^ *env:\s*(.*)$/);
    if (!envHeader) continue;
    if (envHeader[1].trim() !== '') {
      throw new Error(`unsupported inline env form in "${STEP_NAME}" step: ${line.trim()}`);
    }
    for (let j = i + 1; j < end; j += 1) {
      const entry = lines[j];
      if (isBlankOrComment(entry)) continue;
      if (indentOf(entry) <= keyIndent) break;
      const key = entry.match(/^ *([A-Za-z_][A-Za-z0-9_]*)\s*:/);
      if (!key) throw new Error(`unsupported env entry in "${STEP_NAME}" step: ${entry.trim()}`);
      names.push(key[1]);
    }
  }
  return names;
}

// Reads the names of a block-form `env:` map whose header sits at exactly
// `indent` inside lines[from, to). Fails closed on a form it cannot read.
function envMapNames(lines, from, to, indent, where) {
  const names = [];
  for (let i = from; i < to; i += 1) {
    const line = lines[i];
    if (isBlankOrComment(line) || indentOf(line) !== indent) continue;
    const header = line.match(/^ *env:\s*(.*)$/);
    if (!header) continue;
    if (header[1].trim() !== '') throw new Error(`unsupported inline env form at ${where}: ${line.trim()}`);
    for (let j = i + 1; j < to; j += 1) {
      const entry = lines[j];
      if (isBlankOrComment(entry)) continue;
      if (indentOf(entry) <= indent) break;
      const key = entry.match(/^ *([A-Za-z_][A-Za-z0-9_]*)\s*:/);
      if (!key) throw new Error(`unsupported env entry at ${where}: ${entry.trim()}`);
      names.push(key[1]);
    }
  }
  return names;
}

// Env the unit step inherits: the workflow-level `env:` and the `env:` of the job
// that contains the step. A step-only scan would pass an application secret set
// one level up, which reaches the test process just the same.
export function inheritedEnvNames(yaml) {
  const lines = yaml.split(/\r?\n/);
  const start = lines.findIndex((line) => STEP_RE.test(line));
  if (start < 0) throw new Error(`expected exactly one "${STEP_NAME}" step, found 0`);
  const firstKey = lines.find((line) => !isBlankOrComment(line));
  const topIndent = firstKey ? indentOf(firstKey) : 0;
  const names = envMapNames(lines, 0, lines.length, topIndent, 'workflow level');
  const jobsAt = lines.findIndex((line) => indentOf(line) === topIndent && /^ *jobs:\s*$/.test(line));
  if (jobsAt < 0 || jobsAt > start) throw new Error('unit step is not inside a jobs: map');
  let jobAt = -1;
  for (let i = start - 1; i > jobsAt; i -= 1) {
    if (!isBlankOrComment(lines[i]) && indentOf(lines[i]) > topIndent && /^ *[A-Za-z0-9_-]+:\s*$/.test(lines[i])
      && lines.slice(jobsAt + 1, i).every((l) => isBlankOrComment(l) || indentOf(l) >= indentOf(lines[i]))) {
      jobAt = i;
      break;
    }
  }
  if (jobAt < 0) throw new Error('could not find the job that contains the unit step');
  const jobIndent = indentOf(lines[jobAt]);
  let jobEnd = lines.length;
  for (let i = jobAt + 1; i < lines.length; i += 1) {
    if (!isBlankOrComment(lines[i]) && indentOf(lines[i]) <= jobIndent) { jobEnd = i; break; }
  }
  const propLine = lines.slice(jobAt + 1, jobEnd).find((l) => !isBlankOrComment(l));
  if (propLine) names.push(...envMapNames(lines, jobAt + 1, jobEnd, indentOf(propLine), 'job level'));
  return names;
}

export function applicationEnvViolations(yaml) {
  return [...inheritedEnvNames(yaml), ...unitStepEnvNames(yaml)]
    .filter((name) => !ALLOWED_UNIT_ENV.has(name));
}

const unitStep = (envLines) => `jobs:
  build:
    steps:
      - uses: actions/checkout@v4
      - name: Run unit tests with coverage
        run: npm run test:cov -- --passWithNoTests --maxWorkers=2
        env:
${envLines.map((l) => `          ${l}`).join('\n')}
      - name: Upload backend coverage report
        run: echo done
`;

test('backend-deploy.yml unit step is found and its env is actually read', () => {
  const names = unitStepEnvNames(readFileSync(WORKFLOW, 'utf8'));
  assert.ok(names.includes('NODE_OPTIONS'), `parser read no env from the step: ${names}`);
});

test('backend-deploy.yml unit step injects no application env', () => {
  assert.deepEqual(applicationEnvViolations(readFileSync(WORKFLOW, 'utf8')), []);
});

test('negative: an injected SUPABASE_JWT_SECRET in the unit step is rejected', () => {
  const yaml = unitStep(["NODE_OPTIONS: '--max-old-space-size=8192'", "SUPABASE_JWT_SECRET: 'x'"]);
  assert.deepEqual(applicationEnvViolations(yaml), ['SUPABASE_JWT_SECRET']);
});

for (const name of ['DATABASE_URL', 'ENCRYPTION_KEY', 'FRONTEND_URL', 'SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY',
  'EVENT_FEED_CURSOR_SECRET', 'VITE_SUPABASE_URL', 'MARKETING_URL', 'NODE_ENV']) {
  test(`negative: an injected ${name} in the unit step is rejected`, () => {
    const yaml = unitStep([`${name}: 'value'`]);
    assert.deepEqual(applicationEnvViolations(yaml), [name]);
  });
}

test('negative: a missing unit-test step throws instead of passing', () => {
  const yaml = unitStep(["NODE_OPTIONS: '1'"]).replace(`name: ${STEP_NAME}`, 'name: Something else');
  assert.throws(() => applicationEnvViolations(yaml), /expected exactly one/);
});

test('negative: an inline env map the parser cannot read throws instead of passing', () => {
  const yaml = unitStep([]).replace('        env:\n', '        env: { SUPABASE_JWT_SECRET: x }\n');
  assert.throws(() => applicationEnvViolations(yaml), /unsupported inline env form/);
});

test('positive: a unit step with only NODE_OPTIONS is accepted', () => {
  assert.deepEqual(applicationEnvViolations(unitStep(["NODE_OPTIONS: '1'"])), []);
});

test('negative: application env set at job level reaches the unit step and is caught', () => {
  const yaml = unitStep(["NODE_OPTIONS: '1'"]).replace('  build:\n', '  build:\n    env:\n      SUPABASE_JWT_SECRET: x\n');
  assert.deepEqual(applicationEnvViolations(yaml), ['SUPABASE_JWT_SECRET']);
});

test('negative: application env set at workflow level reaches the unit step and is caught', () => {
  const yaml = `env:\n  DATABASE_URL: postgres://x\n${unitStep(["NODE_OPTIONS: '1'"])}`;
  assert.deepEqual(applicationEnvViolations(yaml), ['DATABASE_URL']);
});

test('positive: env on a sibling job does not count against the unit step', () => {
  const yaml = `${unitStep(["NODE_OPTIONS: '1'"])}\n  deploy:\n    env:\n      SUPABASE_JWT_SECRET: x\n    steps:\n      - run: echo deploy\n`;
  assert.deepEqual(applicationEnvViolations(yaml), []);
});
