import { randomUUID } from 'node:crypto';

/**
 * Feature 76 FR-006 / FR-008 / US-76.2 cron wiring.
 *
 * Pure orchestration used by `WebhookCronController`: a time-budgeted loop over
 * the leased outbox worker (`WebhookProcessor.drain`, which also reclaims
 * expired leases) followed by the age-based retention purge
 * (`WebhookRetentionService.purgeExpired`). Deny by default (FR-001): when the
 * webhook feature is not admitted no delivery or purge effect runs at all.
 */

/** Default wall-clock budget for one cron invocation (function maxDuration is 300 s). */
export const WEBHOOK_DRAIN_DEFAULT_BUDGET_MS = 45_000;
/** Hard ceiling so a misconfigured env value cannot exceed the function limit. */
export const WEBHOOK_DRAIN_MAX_BUDGET_MS = 240_000;
/** Default deliveries claimed per drain call (matches WebhookProcessor default). */
export const WEBHOOK_DRAIN_DEFAULT_BATCH = 10;
/** Bounded batch: never claim more than 100 rows per call. */
export const WEBHOOK_DRAIN_MAX_BATCH = 100;

export interface WebhookDrainer {
  drain(workerId?: string, batch?: number, now?: Date): Promise<number>;
}

export interface WebhookRetentionPurger {
  purgeExpired(now?: Date): Promise<Record<string, unknown>>;
}

export type WebhookCronResult =
  | {
      admitted: false;
      reason: 'not_admitted';
      attempted: 0;
      batches: 0;
      retention: null;
    }
  | {
      admitted: true;
      attempted: number;
      batches: number;
      budget_exhausted: boolean;
      retention: Record<string, unknown>;
    };

export interface WebhookCronOptions {
  budgetMs: number;
  batch: number;
  workerId?: string;
  clock?: () => number;
}

function boundedInt(
  raw: string | undefined,
  fallback: number,
  min: number,
  max: number,
): number {
  const n = Number(raw);
  if (raw === undefined || raw.trim() === '' || !Number.isFinite(n))
    return fallback;
  return Math.min(max, Math.max(min, Math.floor(n)));
}

/** Read WEBHOOK_DRAIN_BUDGET_MS / WEBHOOK_DRAIN_BATCH with safe, clamped defaults. */
export function webhookCronOptionsFromEnv(
  env: NodeJS.ProcessEnv = process.env,
): WebhookCronOptions {
  return {
    budgetMs: boundedInt(
      env.WEBHOOK_DRAIN_BUDGET_MS,
      WEBHOOK_DRAIN_DEFAULT_BUDGET_MS,
      1_000,
      WEBHOOK_DRAIN_MAX_BUDGET_MS,
    ),
    batch: boundedInt(
      env.WEBHOOK_DRAIN_BATCH,
      WEBHOOK_DRAIN_DEFAULT_BATCH,
      1,
      WEBHOOK_DRAIN_MAX_BATCH,
    ),
  };
}

/**
 * Run one cron cycle. Loops `drain` until it reports no attempted delivery or
 * the budget is spent; concurrent invocations are safe because each claim is
 * a conditional update that only one worker can win. One worker id is used for
 * the whole invocation so lease ownership is attributable in logs.
 */
export async function runWebhookCron(
  admitted: () => boolean,
  processor: WebhookDrainer,
  retention: WebhookRetentionPurger,
  opts: WebhookCronOptions,
): Promise<WebhookCronResult> {
  if (!admitted()) {
    return {
      admitted: false,
      reason: 'not_admitted',
      attempted: 0,
      batches: 0,
      retention: null,
    };
  }
  const clock = opts.clock ?? Date.now;
  const workerId = opts.workerId ?? randomUUID();
  const started = clock();
  let attempted = 0;
  let batches = 0;
  let budgetExhausted = true;
  while (clock() - started < opts.budgetMs) {
    // Re-check the kill switch before each batch (Rollout: checked before each attempt).
    if (!admitted()) {
      budgetExhausted = false;
      break;
    }
    const n = await processor.drain(workerId, opts.batch, new Date(clock()));
    batches += 1;
    attempted += n;
    if (n === 0) {
      budgetExhausted = false;
      break;
    }
  }
  const purge = admitted()
    ? await retention.purgeExpired(new Date(clock()))
    : { purged: false, reason: 'not_admitted' };
  return {
    admitted: true,
    attempted,
    batches,
    budget_exhausted: budgetExhausted,
    retention: purge,
  };
}
