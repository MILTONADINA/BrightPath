import type { INestApplicationContext } from '@nestjs/common';
import { JobQueueController } from '../queues/job-queue.controller';
import { PaymentCleanupCronController } from '../finance/payment-cleanup-cron.controller';
import { SubscriptionCronController } from '../subscriptions/subscription-cron.controller';
import { EventsCronController } from '../events/events-cron.controller';
import { CommOutboxDrainController } from '../communication/outbox/comm-outbox-drain.controller';
import { PrincipalExitFenceCronController } from '../auth/principal-exit-fence-cron.controller';
import { CohortExportCronController } from '../export/cohort-export-cron.controller';
import { EvidenceHoldExpiryController } from '../communication/evidence-hold-expiry.controller';
import { TertiaryNoticeDispatchCronController } from '../attendance/tertiary-notice-dispatch-cron.controller';
import { AuditIntegrityCronController } from '../audit/audit-integrity-cron.controller';

/**
 * Host-cron registry: every scheduled path in backend/cron-schedule.json maps to one
 * entry here and invokes the SAME controller handler the HTTP route runs. Only
 * the transport differs: the HTTP route is CronSecretGuard-protected, while the
 * CLI runs in-process from a local shell with no network listener. The host
 * scheduler (deploy/selfhost/crontab.example) uses neither in-process path: it
 * calls each `vercelPath` over loopback HTTP through cli/call-cron.ts.
 * `cron-jobs.spec.ts` fails if cron-schedule.json and this registry drift apart.
 * (`vercelPath` keeps its historical name; backend/vercel.json declares no crons.)
 */
export interface CronJobDefinition {
  /** CLI argument: `node dist/cli/run-cron.js <name>`. */
  readonly name: string;
  /** The scheduled HTTP path this job mirrors (cron-schedule.json `crons[].path`). */
  readonly vercelPath: string;
  /** Runs the job's handler against an initialised Nest application context. */
  readonly run: (context: INestApplicationContext) => Promise<unknown>;
}

export const CRON_JOBS: readonly CronJobDefinition[] = [
  {
    name: 'drain',
    vercelPath: '/api/v1/internal/jobs/drain',
    run: (context) => context.get(JobQueueController).drain(),
  },
  {
    name: 'payment-cleanup',
    vercelPath: '/api/v1/internal/cron/payment-cleanup',
    run: (context) => context.get(PaymentCleanupCronController).run(),
  },
  {
    name: 'subscription-lifecycle',
    vercelPath: '/api/v1/internal/cron/subscription-lifecycle',
    run: (context) => context.get(SubscriptionCronController).run(),
  },
  {
    name: 'event-feed-retention',
    vercelPath: '/api/v1/internal/cron/event-feed-retention',
    run: (context) => context.get(EventsCronController).run(),
  },
  {
    name: 'comm-outbox',
    vercelPath: '/api/v1/internal/cron/comm-outbox',
    run: (context) => context.get(CommOutboxDrainController).run(),
  },
  {
    name: 'principal-exit-fence',
    vercelPath: '/api/v1/internal/cron/principal-exit-fence',
    run: (context) => context.get(PrincipalExitFenceCronController).run(),
  },
  {
    name: 'cohort-export-generate',
    vercelPath: '/api/v1/internal/cron/cohort-export-generate',
    run: (context) => context.get(CohortExportCronController).run(),
  },
  {
    // features/feature-09 FR-004: append-only expiry records for past-due holds.
    name: 'comm-evidence-expiry',
    vercelPath: '/api/v1/internal/cron/comm-evidence-expiry',
    run: (context) => context.get(EvidenceHoldExpiryController).run(),
  },
  {
    // features/feature-78 FR-008: scheduled audit seal/checkpoint/verify pass.
    // (The file-purge schedule was removed with feature-15 FR-010, 75fb3a8e9.)
    name: 'audit-integrity',
    vercelPath: '/api/v1/internal/cron/audit-integrity',
    run: (context) => context.get(AuditIntegrityCronController).run(),
  },
  {
    name: 'tertiary-notice-dispatch',
    vercelPath: '/api/v1/internal/cron/tertiary-notice-dispatch',
    run: (context) => context.get(TertiaryNoticeDispatchCronController).run(),
  },
];

/** Returns the registry entry for an exact job name, or undefined. */
export function findCronJob(name: string): CronJobDefinition | undefined {
  return CRON_JOBS.find((job) => job.name === name);
}
