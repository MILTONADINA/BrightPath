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
