import 'reflect-metadata';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { RELEASE_CATALOGUE_ENTRIES } from './release-catalogue.entries';
import { CronSecretGuard } from '../common/guards/cron-secret.guard';
import { JobQueueController } from '../queues/job-queue.controller';
import { CommOutboxDrainController } from '../communication/outbox/comm-outbox-drain.controller';
import { AuditIntegrityCronController } from '../audit/audit-integrity-cron.controller';
import { AUDIT_INTEGRITY_CADENCE } from '../audit/audit-integrity-pass.helper';

/**
 * Scheduled triggers in the release catalogue (CTO delegated decisions of
 * 2026-12-11, delegated and not owner-signed: decision 1 host cron over HTTP
 * with the cron secret, decision 5 proposed ids, decision 6 which jobs are on
 * at launch). Listing is not enabling: these entries only make the three
 * routes known and classed; nothing here admits or runs them.
 */
const BACKEND = resolve(__dirname, '..', '..');
const REPO = resolve(BACKEND, '..');
const DECISIONS =
  'docs/product/owner-decisions/CTO_DELEGATED_DECISIONS_2026-12-11-SCHEDULER.md';

/** Decision 6: on at launch. Decision 5: proposed ids, frozen at merge. */
const ON_AT_LAUNCH: Record<string, string> = {
  'job.queue.drain': 'GET /api/v1/internal/jobs/drain',
  'communication.outbox.drain': 'GET /api/v1/internal/cron/comm-outbox',
  'audit.integrity.run_pass': 'GET /api/v1/internal/cron/audit-integrity',
};

const scheduled = RELEASE_CATALOGUE_ENTRIES.filter(
  (e) => e.operation_class === 'SCHEDULED_JOB',
);
const cronPaths = (
  JSON.parse(readFileSync(resolve(BACKEND, 'cron-schedule.json'), 'utf8')) as {
    crons: { path: string }[];
  }
).crons.map((c) => `GET ${c.path}`);

function byId(id: string) {
  const entry = RELEASE_CATALOGUE_ENTRIES.find(
    (e) => e.catalogue_operation_id === id,
  );
  if (!entry) throw new Error(`missing ${id}`);
  return entry;
}

describe('scheduled triggers in the release catalogue (delegated decisions 2026-12-11)', () => {
  it('lists exactly the three jobs that are on at launch, with the proposed ids and exact bindings', () => {
    expect(
      Object.fromEntries(
        scheduled.map((e) => [e.catalogue_operation_id, e.binding]),
      ),
    ).toEqual(ON_AT_LAUNCH);
  });

  it('classes each as a machine-authenticated, cohort-free scheduled job', () => {
    for (const e of scheduled) {
      expect([e.authentication_class, e.scope_kind]).toEqual([
        'MACHINE',
        'PUBLICATION',
      ]);
      expect(e.boot_route_kind).toBeUndefined();
      expect(e.boot_rule).toBeUndefined();
      expect(e.semantic_digest).toBe(`sem.v1:${e.catalogue_operation_id}`);
      expect(e.gates).toEqual(
        expect.arrayContaining(['cron-secret', 'manifest-admission']),
      );
    }
  });

  it('binds only routes the scheduler calls, and leaves the other scheduled routes unmapped (decision 6)', () => {
    const catalogued = new Set(RELEASE_CATALOGUE_ENTRIES.map((e) => e.binding));
    for (const binding of Object.values(ON_AT_LAUNCH))
      expect(cronPaths).toContain(binding);
    const off = cronPaths.filter(
      (p) => !Object.values(ON_AT_LAUNCH).includes(p),
    );
    expect(off).toHaveLength(cronPaths.length - 3);
    expect(off.filter((p) => catalogued.has(p))).toEqual([]);
    expect(off).toContain('GET /api/v1/internal/cron/principal-exit-fence');
  });

  it('keeps every mapped route behind the cron secret', () => {
    for (const controller of [
      JobQueueController,
      CommOutboxDrainController,
      AuditIntegrityCronController,
    ]) {
      const guards = (Reflect.getMetadata(GUARDS_METADATA, controller) ??
        []) as unknown[];
      expect(guards).toContain(CronSecretGuard);
    }
  });

  it('declares the effect bound each controller actually uses', () => {
    const outboxSource = readFileSync(
      resolve(
        __dirname,
        '../communication/outbox/comm-outbox-drain.controller.ts',
      ),
      'utf8',
    );
    const outboxLimit = Number(
      /worker\.drain\((\d+)\)/.exec(outboxSource)?.[1],
    );
    expect(byId('communication.outbox.drain').effect_bound).toBe(outboxLimit);
    expect(byId('audit.integrity.run_pass').effect_bound).toBe(
      AUDIT_INTEGRITY_CADENCE.scopesPerInvocation,
    );
    const policyMigration = readFileSync(
      resolve(
        REPO,
        'supabase/migrations/20261110124412_95_job_leases_and_schedules.sql',
      ),
      'utf8',
    );
    const maxWork = Number(
      /max_work BETWEEN 1 AND (\d+)/.exec(policyMigration)?.[1],
    );
    expect(byId('job.queue.drain').effect_bound).toBe(maxWork);
  });

  it('cites a decision record that says it is delegated and not owner-signed', () => {
    expect(existsSync(resolve(REPO, DECISIONS))).toBe(true);
    const text = readFileSync(resolve(REPO, DECISIONS), 'utf8');
    expect(text).toMatch(/not an owner signature/i);
    expect(text).not.toMatch(/^\s*status:\s*signed/im);
    const entriesSource = readFileSync(
      resolve(__dirname, 'release-catalogue.entries.ts'),
      'utf8',
    );
    expect(entriesSource).toContain(
      'CTO_DELEGATED_DECISIONS_2026-12-11-SCHEDULER.md',
    );
  });
});
