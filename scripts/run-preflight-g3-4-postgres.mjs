#!/usr/bin/env node
// INV-TENANCY-010: opt-in real-PG counterpart; shared CI integration is separate.
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { setTimeout } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';
import { censusSources, ROOT } from './lib/preflight-g3-4-census.mjs';
import { MIGRATION_FILE } from './lib/pglite-whole-chain-replay.mjs';
import { singleTapCounts } from './lib/node-test-count.mjs';

export function requireProofSummary(output, status, domain, tables) {
  const counts = singleTapCounts(output);
  const metric = (name) => counts[name] ?? NaN;
  const summaries = [
    ...output.matchAll(
      /^# G3\.4 ([a-z-]+): engine=postgresql migrations=(\d+) replay_failures=0 tables=(\d+)$/gm
    ),
  ];
  assert.ok(
    status === 0 &&
      summaries.length === 1 &&
      summaries[0][1] === domain &&
      Number(summaries[0][2]) >= 705 &&
      Number(summaries[0][3]) === tables &&
      tables > 0 &&
      metric('tests') === tables + 1 &&
      metric('pass') === tables + 1 &&
      ['fail', 'cancelled', 'skipped', 'todo'].every((m) => metric(m) === 0),
    `incomplete PG proof: domain=${domain} exit=${status}`
  );
  return metric('tests');
}

const docker = (...args) =>
  execFileSync('docker', args, {
    encoding: 'utf8',
    timeout: 60000,
    stdio: ['ignore', 'pipe', 'pipe'],
  });

async function runDomain(domain, tables) {
  const container = `bp-job-g34-${randomUUID()}`;
  const password = randomUUID(); // Synthetic, used only by this owned container.
  let owned = false;
  try {
    docker(
      'run',
      '--detach',
      '--rm',
      '--name',
      container,
      '--label',
      `com.brightpath.pg-rls=${container}`,
      '--publish',
      '127.0.0.1::5432',
      '--tmpfs',
      '/var/lib/postgresql/data',
      '--env',
      'POSTGRES_USER=postgres',
      '--env',
      `POSTGRES_PASSWORD=${password}`,
      '--env',
      'POSTGRES_DB=bp_g34',
      '--health-cmd',
      'pg_isready -h 127.0.0.1 -U postgres -d bp_g34',
      '--health-interval',
      '1s',
      '--health-timeout',
      '2s',
      '--health-retries',
      '45',
      'postgres:17-alpine'
    );
    owned = true;
    console.log(`G3.4 PG owned container: ${container}`);
    let healthy = false;
    for (let attempt = 0; attempt < 45; attempt++) {
      if (
        docker('inspect', '--format', '{{.State.Health.Status}}', container).trim() === 'healthy'
      ) {
        healthy = true;
        break;
      }
      await setTimeout(1000);
    }
    assert.ok(healthy, 'owned PostgreSQL container did not become healthy');
    const ports = JSON.parse(
      docker('inspect', '--format', '{{json .NetworkSettings.Ports}}', container)
    );
    assert.equal(ports['5432/tcp'].length, 1);
    const { HostIp, HostPort } = ports['5432/tcp'][0];
    assert.equal(HostIp, '127.0.0.1');
    const suffix = domain.replaceAll('-', '_');
    const result = spawnSync(
      process.execPath,
      [
        '--test',
        '--test-concurrency=1',
        '--test-reporter=tap',
        `supabase/migrations/tests/preflight_g3_4_${suffix}.test.mjs`,
      ],
      {
        cwd: ROOT,
        env: {
          ...process.env,
          G34_POSTGRES_CONTAINER: container,
          G34_POSTGRES_URL: `postgresql://postgres:${password}@127.0.0.1:${HostPort}/bp_g34`,
        },
        encoding: 'utf8',
        timeout: 600000,
        maxBuffer: 20 * 1024 * 1024,
      }
    );
    const output = (result.stdout ?? '') + (result.stderr ?? '');
    process.stdout.write(output);
    if (result.error) throw result.error;
    const tests = requireProofSummary(output, result.status, domain, tables);
    console.log(
      `PG_RLS_DOMAIN_PASS domain=${domain} tables=${tables} tests=${tests} exit=${result.status}`
    );
    return tests;
  } finally {
    if (owned) {
      docker('rm', '--force', container);
      const remaining = docker('ps', '-aq', '--filter', `name=^/${container}$`).trim();
      assert.equal(remaining, '', 'owned PostgreSQL container survived cleanup');
      console.log(`PG_RLS_CLEANUP removed=${container} remaining=0`);
    }
  }
}

async function main() {
  const args = process.argv.slice(2);
  const domains = ['academic', 'finance', 'identity-platform'];
  assert.ok(
    args.length === 0 || (args.length === 2 && args[0] === '--domain' && domains.includes(args[1])),
    'usage: node scripts/run-preflight-g3-4-postgres.mjs [--domain academic|finance|identity-platform]'
  );
  docker('info'); // Refusal is NOT RUN, never a PGlite fallback.
  try {
    docker('image', 'inspect', 'postgres:17-alpine');
  } catch {
    docker('pull', 'postgres:17-alpine');
  }
  const census = censusSources();

  // 136 = 133 + item 20's two identity bindings + item 39's asset.alert.list.
  // 146 = 136 + the ten scheduler.* SCHEDULED_JOB entries (INV-AUTHZ-156).
  // 148 = 146 + OWNER-INVITE-002 platform invitation and A5 setup.
  // Combined SEC-090/092 landing: measured 149 = 148 + security.lockouts.read, no new tables. First-school integration
  // (measured 155): + release.authority.change_cohort, academic.year.create, learner.onboard.create and SEC-127's
  // auth.bff.web_session_mfa_{factors,enroll,replace}.
  // 175 measured by catalogue-owner-pass2-measure-20261222.mjs:
  // 170 + two own-session reads, tenant restrict/lift and journey signal read.
  // Integration round 4: 176 measured by b84-integration-repairs-r4-measure-20261222.mjs,
  // adding only publication.policy.current.read; table pins await canonical inventory refresh.
  // 179 = 176 + the three DISABLED notification.inbox.* routes; 316 tables unchanged.
  // Joined with the three approver naming routes: 182 (measured on the joined tree).
  // Capability grant issue and withdraw (pull request 1003): 184 (measured on the joined tree).
  assert.equal(census.operations.length, 184);
  // asset.alert.list adds stock_movements to the conservative import-closure census;
  // 302 = 238 + the tables reached by the scheduler.* entries' import closure. Measured 304: dev already measured 303
  // (this pin was stale at 302 on f2df2f0d68, matching preflight-g3-4.helper.mjs's 303), + learner_onboard_intents,
  // reached only by learner.onboard.create (backend/src/learner-onboard/learner-onboard.helper.ts).
  // 308 = 307 + existing stock_reservations, reached by the quarantine's held-stock check.
  // Measured coverage count: 316 (docs/evidence/b85-four-reds/measure.mjs).
  // f72f82cb42's own-session and journey-signal bindings reach eight existing
  // tables beyond 86ec3c0dc9's measured 308; no ACL/RLS assertion changes.
  // 319 = 318 + access_write_fences, counted by the closure since train 10 (dev b1381a0371; not at
  // c898248525). Ledger BM-153: supervisor ruling 2026-12-23, owner confirms before main.
  // Review file: merge-receipts/verifier-inbox-pins-811e048e38.json.
  assert.equal(census.tables.length, 319);

  const inputs = new Set(census.operations.flatMap((o) => o.sources));
  for (const path of [
    'backend/prisma/schema.prisma',
    'backend/operation-catalogue.json',
    'backend/src/release-catalogue/release-catalogue.entries.ts',
    'scripts/migration-rls-control-plane-allowlist.json',
    'scripts/lib/pglite-whole-chain-replay.mjs',
    'scripts/lib/preflight-g3-4-census.mjs',
    'scripts/lib/preflight-g3-4-postgres.mjs',
    'scripts/run-preflight-g3-4-postgres.mjs',
    'scripts/preflight-g3-4-postgres.test.mjs',
    'supabase/migrations/tests/preflight-g3-4.helper.mjs',
    ...domains.map(
      (d) => `supabase/migrations/tests/preflight_g3_4_${d.replaceAll('-', '_')}.test.mjs`
    ),
    ...readdirSync(join(ROOT, 'supabase/migrations'))
      .filter((f) => MIGRATION_FILE.test(f))
      .map((f) => `supabase/migrations/${f}`),
  ])
    inputs.add(path);
  const digest = createHash('sha256');
  for (const path of [...inputs].sort())
    digest
      .update(path)
      .update('\0')
      .update(readFileSync(join(ROOT, path)))
      .update('\0');
  const commit = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: ROOT, encoding: 'utf8' }).trim();
  console.log(
    `PG_RLS_SOURCE commit=${commit} inputs=${inputs.size} sha256=${digest.digest('hex')}`
  );
  console.log(
    `PG_RLS_IMAGE ${docker('image', 'inspect', '--format', '{{.Id}}', 'postgres:17-alpine').trim()}`
  );
  const selected = args.length === 0 ? domains : [args[1]];
  let tests = 0;
  let tables = 0;
  for (const domain of selected) {
    const count = census.tables.filter((r) => r.domain === domain).length;
    tests += await runDomain(domain, count);
    tables += count;
  }
  console.log(`PG_RLS_PASS domains=${selected.length} tables=${tables} tests=${tests} exit=0`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
