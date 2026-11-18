import { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import { QUEUE_NAMES } from './queue.constants';
import { enqueueInTransaction } from './job-outbox.helper';

/** Lightweight handle returned by every enqueue method (NOT a BullMQ Job). */
export interface JobHandle {
  id: string;
}

/** Per-queue status snapshot. */
export interface QueueStatus {
  waiting: number;
  active: number;
  completed: number;
  failed: number;
}

/**
 * FR-001: the owning domain transition's transaction client. When a caller
 * passes it, the job row is inserted through `enqueueInTransaction` inside
 * THAT transaction, so the domain write and its job commit or roll back
 * together. Without it the job is a standalone insert, which is only correct
 * for a caller that has no domain write to share (documented at each such
 * call site).
 */
export type QueueTransactionClient = Prisma.TransactionClient;

export interface EnqueueRequest {
  queue: string;
  name: string;
  payload: unknown;
  maxAttempts: number;
  tenantId?: string;
  organizationId?: string | null;
  actorUserId?: string | null;
  dedupeKey?: string | null;
}

/** tenant_id is a uuid column; coerce empty/invalid strings to null. */
export function toUuidOrNull(value?: string | null): string | null {
  if (!value) return null;
  const uuid =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  return uuid.test(value) ? value : null;
}

/** Insert one durable job, in the caller's transaction when one is given. */
export async function enqueueJob(
  prisma: PrismaService,
  req: EnqueueRequest,
  tx?: QueueTransactionClient,
): Promise<JobHandle> {
  const tenantId = toUuidOrNull(req.tenantId);
  if (tx) {
    const job = await enqueueInTransaction(tx, {
      queue: req.queue,
      name: req.name,
      payload: req.payload as Prisma.InputJsonValue,
      tenantId,
      organizationId: req.organizationId ?? null,
      actorUserId: req.actorUserId ?? null,
      dedupeKey: req.dedupeKey ?? null,
      maxAttempts: req.maxAttempts,
    });
    return { id: job.id };
  }
  const row = await prisma.job_queue.create({
    data: {
      queue: req.queue,
      name: req.name,
      payload: req.payload as Prisma.InputJsonValue,
      max_attempts: req.maxAttempts,
      tenant_id: tenantId,
    },
    select: { id: true },
  });
  return { id: row.id };
}

function toStatus(count: (status: string) => number): QueueStatus {
  return {
    waiting: count('pending'),
    active: count('processing'),
    completed: count('completed'),
    failed: count('failed'),
  };
}

export async function readQueueStatus(
  prisma: PrismaService,
  queueName: keyof typeof QUEUE_NAMES,
): Promise<QueueStatus> {
  const queue = QUEUE_NAMES[queueName];
  const rows = await prisma.job_queue.groupBy({
    by: ['status'],
    where: { queue },
    _count: { _all: true },
  });
  const counts = new Map(rows.map((r) => [r.status, r._count._all]));
  return toStatus((s) => counts.get(s) ?? 0);
}

export async function readAllQueueStatuses(
  prisma: PrismaService,
): Promise<Array<{ queue: string } & QueueStatus>> {
  // prisma-scan-allow-unbounded: ONE grouped query bounded by QUEUE_NAMES x status
  const rows = await prisma.job_queue.groupBy({
    by: ['queue', 'status'],
    _count: { _all: true },
  });
  const at = (q: string, s: string) =>
    rows.find((r) => r.queue === q && r.status === s)?._count._all ?? 0;
  return Object.entries(QUEUE_NAMES).map(([k, q]) => ({
    queue: k,
    ...toStatus((s) => at(q, s)),
  }));
}
