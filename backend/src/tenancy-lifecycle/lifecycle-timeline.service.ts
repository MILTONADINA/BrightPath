import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { mergeTimelineFacts } from './lifecycle-timeline-merge.helper';

export type LifecycleTimelineSource =
  | 'restriction'
  | 'suspension'
  | 'cancellation'
  | 'subscription_terms'
  | 'trial';

/** One control-plane fact. No school content, no request payload. */
export interface LifecycleTimelineEntry {
  id: string;
  source: LifecycleTimelineSource;
  subject_id: string;
  transition: string;
  occurred_at: Date;
  effective_at: Date | null;
  actor_id: string | null;
  reason: string | null;
}

export interface LifecycleTimelinePage {
  items: LifecycleTimelineEntry[];
  next_cursor: string | null;
}

interface Cursor {
  t: Date;
  id: string;
}

export const LIFECYCLE_TIMELINE_MAX = 100;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export function encodeTimelineCursor(
  entry: Pick<LifecycleTimelineEntry, 'occurred_at' | 'id'>,
): string {
  return Buffer.from(
    JSON.stringify([entry.occurred_at.toISOString(), entry.id]),
  ).toString('base64url');
}

export function decodeTimelineCursor(raw: string | undefined): Cursor | null {
  if (!raw) return null;
  try {
    const [t, id] = JSON.parse(
      Buffer.from(raw, 'base64url').toString('utf8'),
    ) as [string, string];
    const at = new Date(t);
    if (Number.isNaN(at.getTime()) || typeof id !== 'string' || !UUID.test(id))
      throw new Error('bad');
    return { t: at, id };
  } catch {
    throw new DomainException(
      ErrorCode.VALIDATION_FIELD_INVALID,
      'Invalid cursor',
      { field: 'cursor' },
    );
  }
}

/** Strictly-before keyset predicate on (created_at DESC, id DESC). */
function before(cursor: Cursor | null) {
  if (!cursor) return {};
  return {
    OR: [
      { created_at: { lt: cursor.t } },
      { created_at: cursor.t, id: { lt: cursor.id } },
    ],
  };
}

const ORDER = [{ created_at: 'desc' as const }, { id: 'desc' as const }];

/**
 * US-36.3 (feature 36): GET /platform/tenants/:id/lifecycle. Keyset-paged
 * (<= 100) merge of restriction, suspension, cancellation, subscription-terms
 * and trial facts for ONE tenant. Every source query is tenant-predicated and
 * bounded by limit + 1, so the merge never reads more than 5 * 101 rows.
 * Deletion plans live in backend/src/platform (outside this module) and are
 * not merged here.
 */
@Injectable()
export class LifecycleTimelineService {
  constructor(private readonly prisma: PrismaService) {}

  async page(
    tenantId: string,
    limit: number,
    rawCursor?: string,
  ): Promise<LifecycleTimelinePage> {
    const take = Math.min(
      Math.max(Math.trunc(limit) || 25, 1),
      LIFECYCLE_TIMELINE_MAX,
    );
    const cursor = decodeTimelineCursor(rawCursor);
    const tenant = await this.prisma.tenants.findUnique({
      where: { id: tenantId },
      select: { id: true },
    });
    if (!tenant)
      throw new DomainException(ErrorCode.TENANT_NOT_FOUND, 'Tenant not found');

    const where = { tenant_id: tenantId, ...before(cursor) };
    const n = take + 1;
    const [restrictions, suspensions, cancellations, terms, trials] =
      await Promise.all([
        this.prisma.tenant_restriction_events.findMany({
          where,
          orderBy: ORDER,
          take: n,
        }),
        this.prisma.entitlement_suspension_events.findMany({
          where,
          orderBy: ORDER,
          take: n,
        }),
        this.prisma.tenant_cancellation_events.findMany({
          where,
          orderBy: ORDER,
          take: n,
        }),
        this.prisma.tenant_subscription_terms.findMany({
          where,
          orderBy: ORDER,
          take: n,
        }),
        this.prisma.tenant_trials.findMany({ where, orderBy: ORDER, take: n }),
      ]);

    const merged = mergeTimelineFacts(
      restrictions,
      suspensions,
      cancellations,
      terms,
      trials,
    );

    const items = merged.slice(0, take);
    const more = merged.length > take;
    return {
      items,
      next_cursor:
        more && items.length > 0
          ? encodeTimelineCursor(items[items.length - 1])
          : null,
    };
  }
}
