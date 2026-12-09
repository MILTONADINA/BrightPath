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

test('states that the env file is owned by the service user that runs the crontab', () => {
  assert.match(header(), /owned by the service user/);
  assert.match(header(), /mode 0600/);
  assert.doesNotMatch(header(), /root-owned/);
});

test('gives an install step that creates the env file owned by the service user with mode 0600', () => {
  assert.match(header(), /install -o \S+ -g \S+ -m 0600 \S+ \/etc\/brightpath\/backend\.env/);
});

test('does not set SCHEDULER_MODE, which no code reads (scheduling is Vercel Cron or the host crontab itself)', () => {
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

// Example job names: the argument after `run-cron.js` on each scheduled line.
// Comment lines are skipped so the header's `<job>` placeholder is not counted.
function crontabJobNames() {
  return crontab()
    .split('\n')
    .filter((line) => !line.startsWith('#'))
    .map((line) => {
      const m = line.match(/run-cron\.js\s+([a-z0-9-]+)/);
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
