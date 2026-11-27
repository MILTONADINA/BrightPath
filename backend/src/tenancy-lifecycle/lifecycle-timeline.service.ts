import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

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

export function encodeTimelineCursor(entry: Pick<LifecycleTimelineEntry, 'occurred_at' | 'id'>): string {
  return Buffer.from(JSON.stringify([entry.occurred_at.toISOString(), entry.id])).toString('base64url');
}

export function decodeTimelineCursor(raw: string | undefined): Cursor | null {
  if (!raw) return null;
  try {
    const [t, id] = JSON.parse(Buffer.from(raw, 'base64url').toString('utf8')) as [string, string];
    const at = new Date(t);
    if (Number.isNaN(at.getTime()) || typeof id !== 'string' || !UUID.test(id)) throw new Error('bad');
    return { t: at, id };
  } catch {
    throw new DomainException(ErrorCode.VALIDATION_FIELD_INVALID, 'Invalid cursor', { field: 'cursor' });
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

  async page(tenantId: string, limit: number, rawCursor?: string): Promise<LifecycleTimelinePage> {
    const take = Math.min(Math.max(Math.trunc(limit) || 25, 1), LIFECYCLE_TIMELINE_MAX);
    const cursor = decodeTimelineCursor(rawCursor);
    const tenant = await this.prisma.tenants.findUnique({ where: { id: tenantId }, select: { id: true } });
    if (!tenant) throw new DomainException(ErrorCode.TENANT_NOT_FOUND, 'Tenant not found');

    const where = { tenant_id: tenantId, ...before(cursor) };
    const n = take + 1;
    const [restrictions, suspensions, cancellations, terms, trials] = await Promise.all([
      this.prisma.tenant_restriction_events.findMany({ where, orderBy: ORDER, take: n }),
      this.prisma.entitlement_suspension_events.findMany({ where, orderBy: ORDER, take: n }),
      this.prisma.tenant_cancellation_events.findMany({ where, orderBy: ORDER, take: n }),
      this.prisma.tenant_subscription_terms.findMany({ where, orderBy: ORDER, take: n }),
      this.prisma.tenant_trials.findMany({ where, orderBy: ORDER, take: n }),
    ]);

    const merged: LifecycleTimelineEntry[] = [
      ...restrictions.map((e) => ({
        id: e.id, source: 'restriction' as const, subject_id: e.restriction_id,
        transition: e.transition, occurred_at: e.created_at, effective_at: e.effective_at,
        actor_id: e.actor_id, reason: e.reason,
      })),
      ...suspensions.map((e) => ({
        id: e.id, source: 'suspension' as const, subject_id: e.suspension_id,
        transition: e.transition, occurred_at: e.created_at, effective_at: e.effective_at,
        actor_id: e.actor_id, reason: e.reason,
      })),
      ...cancellations.map((e) => ({
        id: e.id, source: 'cancellation' as const, subject_id: e.cancellation_id,
        transition: e.fact, occurred_at: e.created_at, effective_at: null,
        actor_id: e.actor_id, reason: null,
      })),
      ...terms.map((e) => ({
        id: e.id, source: 'subscription_terms' as const, subject_id: e.offer_id,
        transition: e.state, occurred_at: e.created_at, effective_at: e.activated_at,
        actor_id: e.activated_by, reason: null,
      })),
      ...trials.map((e) => ({
        id: e.id, source: 'trial' as const, subject_id: e.offer_id,
        transition: e.state, occurred_at: e.created_at, effective_at: e.starts_at,
        actor_id: e.started_by, reason: null,
      })),
    ].sort((a, b) => {
      const dt = b.occurred_at.getTime() - a.occurred_at.getTime();
      if (dt !== 0) return dt;
      return a.id < b.id ? 1 : a.id > b.id ? -1 : 0;
    });

    const items = merged.slice(0, take);
    const more = merged.length > take;
    return {
      items,
      next_cursor: more && items.length > 0 ? encodeTimelineCursor(items[items.length - 1]) : null,
    };
  }
}
