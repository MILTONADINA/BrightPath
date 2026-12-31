import { createHash } from 'node:crypto';
import type { Prisma } from '@prisma/client';
import type { AuditService } from '../audit/audit.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  canonicalJson,
  isUniqueViolation,
} from '../attendance/attendance-intent.helper';
import type { TertiaryCtx } from './tertiary-scope.helper';
import { callerCursorArgs } from '../common/keyset-pagination.helper';

export type TertiaryTx = Prisma.TransactionClient;

/** Injectable clock: specs replace `now` instead of faking global timers. */
export const tertiaryClock = { now: (): Date => new Date() };

/** SHA-256 hex of a string. */
export function sha256Hex(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

export const PAGE_MAX = 100;

/** Clamp a list page size to the platform ceiling (limit <= 100). */
export function pageSize(limit: number | undefined): number {
  return Math.min(Math.max(limit ?? 25, 1), PAGE_MAX);
}

/**
 * In-transaction audit fact (INV-CONC-002): it commits or rolls back with the
 * official record it describes. Carries opaque ids and codes only.
 */
export async function auditTertiary(
  audit: Pick<AuditService, 'logAwait'>,
  ctx: TertiaryCtx,
  tx: TertiaryTx,
  resourceType: string,
  resourceId: string,
  changes?: Record<string, unknown>,
): Promise<void> {
  await audit.logAwait(
    {
      tenantId: ctx.tenantId,
      userId: ctx.actorId,
      action: 'CREATE',
      resourceType,
      resourceId,
      schoolId: ctx.organizationId,
      changes,
    },
    { tx },
  );
}

/** A refusal is itself audited, by code only, and fails closed. */
export async function auditTertiaryRefusal(
  audit: Pick<AuditService, 'logAwait'>,
  ctx: TertiaryCtx,
  resourceType: string,
  code: string,
): Promise<void> {
  await audit.logAwait(
    {
      tenantId: ctx.tenantId,
      userId: ctx.actorId,
      action: 'CREATE',
      resourceType: `${resourceType}_refusal:${code}`,
      schoolId: ctx.organizationId,
    },
    { failClosed: true },
  );
}

export function intentConflict(): DomainException {
  return new DomainException(
    ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST,
    'This intent was already used for a different request',
  );
}

export function stateConflict(message: string): DomainException {
  return new DomainException(ErrorCode.TERTIARY_STATE_CONFLICT, message);
}

/** Does the stored row carry exactly the request's semantic fields? */
export function intentMatches(
  row: object,
  expected: Record<string, unknown>,
): boolean {
  const stored = row as Record<string, unknown>;
  return Object.entries(expected).every(
    ([key, value]) =>
      canonicalJson(
        stored[key] instanceof Date ? stored[key].toISOString() : stored[key],
      ) === canonicalJson(value instanceof Date ? value.toISOString() : value),
  );
}

export interface IdempotentResult<T> {
  row: T;
  replayed: boolean;
}

/**
 * Replay-safe create. A stored row for the intent with the same semantic
 * fields is the replay (same row back); with different fields the intent is
 * refused. A concurrent duplicate that loses the unique constraint re-reads
 * and replays; losing any other unique key is a state conflict.
 */
export async function createIdempotent<T extends object>(args: {
  find: () => Promise<T | null>;
  expected: Record<string, unknown>;
  create: () => Promise<T>;
  conflictMessage?: string;
}): Promise<IdempotentResult<T>> {
  const settle = (row: T): IdempotentResult<T> => {
    if (!intentMatches(row, args.expected)) throw intentConflict();
    return { row, replayed: true };
  };
  const existing = await args.find();
  if (existing) return settle(existing);
  try {
    return { row: await args.create(), replayed: false };
  } catch (error) {
    if (!isUniqueViolation(error)) throw error;
    const raced = await args.find();
    if (raced) return settle(raced);
    throw stateConflict(
      args.conflictMessage ??
        'The record changed concurrently; reload and retry',
    );
  }
}

export interface KeysetPage<T> {
  data: T[];
  next_cursor: string | null;
}

/** Keyset page ordered by id: reads limit + 1 rows to know whether more follow. */
export async function keysetPage<T extends { id: string }>(
  fetch: (page: {
    take: number;
    orderBy: { id: 'asc' };
    cursor?: { id: string };
    skip?: number;
  }) => Promise<T[]>,
  limit: number | undefined,
  after: string | undefined,
  rowState?: readonly string[],
): Promise<KeysetPage<T>> {
  const size = pageSize(limit);
  const rows = await fetch({
    take: size + 1,
    orderBy: { id: 'asc' },
    ...callerCursorArgs(after, rowState),
  });
  const data = rows.slice(0, size);
  return {
    data,
    next_cursor:
      rows.length > size ? (data[data.length - 1]?.id ?? null) : null,
  };
}

/** A decider may never decide on themselves; refused and audited by code. */
export async function assertNotSelf(
  audit: Pick<AuditService, 'logAwait'>,
  ctx: TertiaryCtx,
  subjectUserId: string | undefined,
  resource: string,
): Promise<void> {
  if (subjectUserId !== undefined && subjectUserId === ctx.actorId) {
    await auditTertiaryRefusal(audit, ctx, resource, 'conflict_of_interest');
    throw new DomainException(
      ErrorCode.TERTIARY_CONFLICT_OF_INTEREST,
      'A decision-maker cannot decide on their own record',
    );
  }
}
