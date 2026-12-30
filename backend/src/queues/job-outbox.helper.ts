import { Prisma } from '@prisma/client';
import { operationPolicyFor } from './job-operation-policy';

/**
 * FR-001: transactional outbox for durable jobs.
 *
 * The owning domain transition passes ITS OWN transaction client; the job row
 * is inserted inside that transaction, so a crash before commit rolls back
 * both the transition and its job, and a crash after commit leaves both
 * (exactly one recoverable job, claimed later under a lease). There is no
 * standalone "enqueue" side channel on this path and no process-local queue.
 *
 * A `dedupe_key` makes a retried transition idempotent: the partial unique
 * index `(queue, dedupe_key) WHERE dedupe_key IS NOT NULL` turns a second
 * insert into a no-op that returns the existing job id.
 */
export interface OutboxJobInput {
  queue: string;
  name: string;
  /** References (ids) only - never secrets or full records. */
  payload: Prisma.InputJsonValue;
  tenantId: string | null;
  organizationId?: string | null;
  actorUserId?: string | null;
  dedupeKey?: string | null;
  scheduleRunId?: string | null;
  runAfter?: Date;
  /**
   * Caller's attempt ceiling. It may only LOWER the catalogued policy value
   * (e.g. imports are never retried), never raise it.
   */
  maxAttempts?: number;
}

export class UnknownJobOperationError extends Error {
  constructor(queue: string) {
    super(`Job operation is not catalogued: ${queue}`);
    this.name = 'UnknownJobOperationError';
  }
}

/** Insert the job in the caller's transaction; returns the (existing) job id. */
export async function enqueueInTransaction(
  tx: Prisma.TransactionClient,
  input: OutboxJobInput,
): Promise<{ id: string; created: boolean }> {
  const policy = operationPolicyFor(input.queue);
  if (!policy) throw new UnknownJobOperationError(input.queue);
  if (input.organizationId && !input.tenantId) {
    // A leaf-school job without its tenant would be an unscoped wildcard.
    throw new UnknownJobOperationError(
      `${input.queue} (school without tenant)`,
    );
  }
  if (input.dedupeKey) {
    const existing = await tx.job_queue.findFirst({
      where: { queue: input.queue, dedupe_key: input.dedupeKey },
      select: { id: true },
    });
    if (existing) return { id: existing.id, created: false };
  }
  const row = await tx.job_queue.create({
    data: {
      queue: input.queue,
      name: input.name,
      payload: input.payload,
      max_attempts:
        input.maxAttempts && input.maxAttempts > 0
          ? Math.min(input.maxAttempts, policy.maxAttempts)
          : policy.maxAttempts,
      tenant_id: input.tenantId,
      organization_id: input.organizationId ?? null,
      actor_user_id: input.actorUserId ?? null,
      dedupe_key: input.dedupeKey ?? null,
      schedule_run_id: input.scheduleRunId ?? null,
      effect_state: policy.external ? 'none' : null,
      ...(input.runAfter ? { run_after: input.runAfter } : {}),
    },
    select: { id: true },
  });
  return { id: row.id, created: true };
}
