// Contract checks for the self-host crontab example. The example is the only
// place that states how the env file is owned and read, so these assertions
// keep its ownership model consistent with how the crontab lines run.
// Lives beside the self-host deploy files, not under backend/: the canonical
// backend verification mounts backend/ only, so a backend spec cannot read it.
//   node --test deploy/selfhost/tests/crontab-example.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const CRONTAB_PATH = join(dirname(fileURLToPath(import.meta.url)), '..', 'crontab.example');
const crontab = () => readFileSync(CRONTAB_PATH, 'utf8');
const header = () =>
  crontab()
    .split('\n')
    .filter((line) => line.startsWith('#'))
    .join('\n');

// INV-VERIFY-159 (CTO delegated decision 1 of 2026-12-11, not owner-signed):
// host cron calls each scheduled route over HTTP with the cron secret, from
// inside the backend service, and no crontab line holds or reads a secret.
test('every scheduled line calls its route over HTTP through call-cron.js inside the backend service', () => {
  const scheduled = crontab()
    .split('\n')
    .filter((line) => line.trim() !== '' && !line.startsWith('#') && !/^[A-Z_]+=/.test(line));
  assert.ok(scheduled.length >= 10, `scheduled lines parsed: ${scheduled.length}`);
  const off = scheduled.filter(
    (line) =>
      !/ docker compose -f "\$BP_COMPOSE" exec -T backend node dist\/cli\/call-cron\.js [a-z0-9-]+ >>/.test(
        line
      )
  );
  assert.deepEqual(off, []);
  assert.doesNotMatch(crontab(), /run-cron\.js/);
});

test('no line holds, reads, sources or prints a secret', () => {
  assert.doesNotMatch(
    crontab(),
    /CRON_SECRET=|Bearer|Authorization|\bset -a\b|\. "\$BP_ENV"|BP_ENV=/
  );
  assert.match(header(), /CRON_SECRET in the backend service's own environment/);
});

test('does not set SCHEDULER_MODE, which no code reads (scheduling is the host crontab itself)', () => {
  assert.doesNotMatch(crontab(), /SCHEDULER_MODE/);
});

// The example must schedule exactly the jobs the backend registry defines — no
// retired job left behind, no registry job omitted. Parse both sides and diff.
const REGISTRY_PATH = join(
  dirname(fileURLToPath(import.meta.url)),
  '..',
  '..',
  '..',
  'backend',
  'src',
  'cli',
  'cron-jobs.ts'
);
const registry = () => readFileSync(REGISTRY_PATH, 'utf8');

// Registry job names: every `name: '<job>'` inside CRON_JOBS. The interface
// field `readonly name: string;` carries no quoted value, so it never matches.
function registryJobNames() {
  return [...registry().matchAll(/name:\s*'([^']+)'/g)].map((m) => m[1]);
}

// Example job names: the argument after `call-cron.js` on each scheduled line.
// Comment lines are skipped so the header's `<job>` placeholder is not counted.
function crontabJobNames() {
  return crontab()
    .split('\n')
    .filter((line) => !line.startsWith('#'))
    .map((line) => {
      const m = line.match(/call-cron\.js\s+([a-z0-9-]+)/);
      return m ? m[1] : null;
    })
    .filter(Boolean);
}

test('crontab.example schedules every registry job and no job the registry does not define', () => {
  const registrySet = new Set(registryJobNames());
  const crontabSet = new Set(crontabJobNames());

  const missingFromCrontab = [...registrySet].filter((n) => !crontabSet.has(n));
  const missingFromRegistry = [...crontabSet].filter((n) => !registrySet.has(n));

  assert.deepEqual(
    missingFromCrontab,
    [],
    `registry jobs not scheduled in crontab.example: ${missingFromCrontab.join(', ')}`
  );
  assert.deepEqual(
    missingFromRegistry,
    [],
    `crontab.example jobs not in the registry: ${missingFromRegistry.join(', ')}`
  );
});

// INV-VERIFY-159. The name diff above is a set comparison: it passes when a job runs twice, runs
// on the wrong schedule or shares another job's lock. The checks below read
// each scheduled line whole and compare it with the hosted declaration
// (backend/cron-schedule.json) through the registry's `vercelPath`.
const BACKEND_PATH = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', 'backend');

// Registry pairs: each CRON_JOBS entry states `name` and then `vercelPath`.
function registryJobPaths() {
  return new Map(
    [...registry().matchAll(/name:\s*'([^']+)',\s*vercelPath:\s*'([^']+)'/g)].map((m) => [
      m[1],
      m[2],
    ])
  );
}

// Hosted schedule per path, as the function target's scheduler reads it.
function hostedSchedules() {
  const config = JSON.parse(readFileSync(join(BACKEND_PATH, 'cron-schedule.json'), 'utf8'));
  return new Map(
    config.crons.map((cron) => [cron.path, cron.schedule.trim().split(/\s+/).join(' ')])
  );
}

// One record per scheduled line: its five time fields, its job, its lock and
// log names, and the schedule the `# Schedule: "..."` comment above it claims.
function crontabEntries() {
  const lines = crontab().split('\n');
  const entries = [];
  lines.forEach((line, index) => {
    const job = line.startsWith('#') ? null : line.match(/call-cron\.js\s+([a-z0-9-]+)/);
    if (!job) return;
    let above = index - 1;
    while (above >= 0 && lines[above].trim() === '') above -= 1;
    entries.push({
      job: job[1],
      schedule: line.trim().split(/\s+/).slice(0, 5).join(' '),
      comment: (lines[above] ?? '').match(/^# Schedule: "([^"]+)"/)?.[1] ?? null,
      lock: line.match(/flock -n \/var\/lock\/bp-([a-z0-9-]+)\.lock\s/)?.[1] ?? null,
      log: line.match(/>>"\$BP_LOG\/([a-z0-9-]+)\.log" 2>&1$/)?.[1] ?? null,
    });
  });
  return entries;
}

test('crontab.example runs each registry job on exactly one line', () => {
  const jobs = crontabEntries().map((entry) => entry.job);
  const repeated = jobs.filter((job, index) => jobs.indexOf(job) !== index);
  assert.deepEqual(repeated, [], `jobs scheduled more than once: ${repeated.join(', ')}`);
  assert.equal(jobs.length, registryJobPaths().size);
});

test('crontab.example fires each job on the schedule backend/cron-schedule.json declares for the same handler', () => {
  const paths = registryJobPaths();
  const hosted = hostedSchedules();
  assert.ok(paths.size >= 10, `registry pairs parsed: ${paths.size}`);
  const drift = crontabEntries()
    .map((entry) => ({ ...entry, hosted: hosted.get(paths.get(entry.job)) ?? null }))
    .filter((entry) => entry.schedule !== entry.hosted || entry.comment !== entry.hosted)
    .map(
      (entry) =>
        `${entry.job}: line "${entry.schedule}", comment "${entry.comment}", cron-schedule.json "${entry.hosted}"`
    );
  assert.deepEqual(drift, []);
});

test('crontab.example gives each job its own lock and its own log', () => {
  // `flock -n` skips a run while the lock is held, so a lock copied from
  // another line would silently drop one of the two jobs.
  const shared = crontabEntries()
    .filter((entry) => entry.lock !== entry.job || entry.log !== entry.job)
    .map((entry) => `${entry.job}: lock ${entry.lock}, log ${entry.log}`);
  assert.deepEqual(shared, []);
});

test('states the release boundary the backend applies to each scheduled route', () => {
  // The global release guards refuse every route a signed manifest has not
  // admitted. While they are installed, the example must say so; once they
  // are not, the note must go.
  const app = readFileSync(join(BACKEND_PATH, 'src', 'app.module.ts'), 'utf8');
  const refuses = /ReleaseOperationGuard/.test(app) && /ReleaseAdmissionGuard/.test(app);
  const stated =
    /RELEASE\.OPERATION\.DISABLED/.test(header()) &&
    /RELEASE_AUTHORITY_UNAVAILABLE/.test(header()) &&
    /release-restricted runtime/.test(header());
  assert.equal(stated, refuses);
});
