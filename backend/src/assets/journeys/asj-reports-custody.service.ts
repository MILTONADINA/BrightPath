import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import {
  clampJourneyLimit,
  resolveJourneyScope,
  scopeWhere,
} from './asj-context.helper';
import { parseAsOf, registerState, type RegisterState } from './asj-reports.helper';
import { asOfStatuses } from './asj-reports-asof.helper';
import { assertReportFieldsAuthorized } from './asj-reports-identity.helper';
import type { AssetJourneyReportQueryDto } from './dto/asj-reports.dto';

/**
 * A holder reference, never an identity: the projection stores a staff id and
 * an acknowledged handover names the recipient's user id. Names, emails and
 * staff numbers need asset.report.identity.view (denied by default).
 */
export type CustodyHolderRef = { type: 'staff' | 'user'; id: string } | null;
export type CustodyHolderSource = 'JOURNEY' | 'PROJECTION' | 'UNKNOWN_AT_AS_OF';

export interface CustodyEvent {
  asset_id: string;
  at: Date;
  holder: CustodyHolderRef;
}

/**
 * Holder at `asOf`: the latest applied journey event on or before `asOf`
 * (acknowledged handover -> recipient; applied revoke/loss/return/reassign ->
 * no holder until a new handover is acknowledged). With no journey event the
 * current projection is used, unless journey events exist only after `asOf`,
 * in which case the holder at `asOf` is reported as unknown, never guessed.
 */
export function holderAtAsOf(
  events: CustodyEvent[],
  assetId: string,
  projected: string | null,
  asOf: Date,
): { holder: CustodyHolderRef; source: CustodyHolderSource } {
  const own = events.filter((e) => e.asset_id === assetId);
  const before = own
    .filter((e) => e.at.getTime() <= asOf.getTime())
    .sort((a, b) => a.at.getTime() - b.at.getTime());
  if (before.length > 0) return { holder: before[before.length - 1].holder, source: 'JOURNEY' };
  if (own.length > 0) return { holder: null, source: 'UNKNOWN_AT_AS_OF' };
  return { holder: projected ? { type: 'staff', id: projected } : null, source: 'PROJECTION' };
}

export interface CustodyRow {
  id: string;
  state: RegisterState;
  location: string | null;
  custodyVersion: number;
  holderRef: CustodyHolderRef;
  holderSource: CustodyHolderSource;
  missing: string[];
}

const CUSTODY_SELECT = {
  id: true,
  status: true,
  location: true,
  assigned_to: true,
  custody_version: true,
} as const;

/** FR-010 custody/location/person report with minimum-necessary fields. */
@Injectable()
export class AssetJourneyCustodyReportService {
  constructor(private readonly prisma: PrismaService) {}

  async custody(actorId: string, query: AssetJourneyReportQueryDto) {
    // Identity fields deny before any read; never stripped silently.
    assertReportFieldsAuthorized(query.fields);
    const scope = await resolveJourneyScope(this.prisma, actorId, 'asset.report.view', query.organizationId);
    const asOf = parseAsOf(query.asOf, new Date());
    const take = clampJourneyLimit(query.limit);
    const where = {
      ...scopeWhere(scope),
      // Same as-of cohort as the register; disposed and missing assets stay.
      OR: [
        { purchase_date: { lte: asOf } },
        { purchase_date: null, created_at: { lte: asOf } },
      ],
      ...(query.categoryId ? { asset_category_id: query.categoryId } : {}),
    };
    const [rows, total] = await Promise.all([
      this.prisma.assets.findMany({
        where: { ...where, ...(query.cursor ? { id: { gt: query.cursor } } : {}) },
        select: CUSTODY_SELECT,
        orderBy: { id: 'asc' },
        take: take + 1,
      }),
      this.prisma.assets.count({ where }),
    ]);
    const page = rows.slice(0, take);
    const [statuses, events] = await Promise.all([
      asOfStatuses(this.prisma, scopeWhere(scope), page, asOf),
      this.custodyEvents(scopeWhere(scope), page.map((r) => r.id)),
    ]);
    const data: CustodyRow[] = page.map((row) => {
      const s = statuses.get(row.id);
      const { holder, source } = holderAtAsOf(events, row.id, row.assigned_to, asOf);
      const missing: string[] = [];
      if (!row.location) missing.push('location');
      if (source === 'UNKNOWN_AT_AS_OF') missing.push('holder_at_as_of');
      return {
        id: row.id,
        state: registerState(s?.status ?? row.status, s?.outOfService ?? false),
        location: row.location,
        custodyVersion: row.custody_version,
        holderRef: holder,
        holderSource: source,
        missing,
      };
    });
    const hasMore = rows.length > take;
    return {
      cohort: { organizationId: scope.organizationId, asOf: asOf.toISOString(), total },
      completeness: {
        rowsWithMissingFields: data.filter((r) => r.missing.length > 0).length,
        sourceVersion: 'assets.custody_version',
        locationSource: 'CURRENT_PROJECTION',
      },
      data,
      meta: { limit: take, hasMore, nextCursor: hasMore ? (page.at(-1)?.id ?? null) : null },
    };
  }

  /** Applied handover acknowledgements and assignment transitions for a page. */
  private async custodyEvents(
    where: { tenant_id: string; organization_id: string },
    ids: string[],
  ): Promise<CustodyEvent[]> {
    if (ids.length === 0) return [];
    const [transitions, handovers] = await Promise.all([
      this.prisma.asset_assignment_transitions.findMany({
        where: { ...where, asset_id: { in: ids }, outcome: 'APPLIED' },
        select: { asset_id: true, created_at: true },
        take: ids.length * 20,
      }),
      this.prisma.asset_handovers.findMany({
        where: { ...where, asset_id: { in: ids }, state: 'ACKNOWLEDGED' },
        select: { handover_id: true, asset_id: true, recipient_id: true },
        take: ids.length * 20,
      }),
    ]);
    const acks = handovers.length
      ? await this.prisma.asset_handover_acks.findMany({
          where: { ...where, handover_id: { in: handovers.map((h) => h.handover_id) } },
          select: { handover_id: true, acknowledged_at: true },
          take: handovers.length,
        })
      : [];
    const ackAt = new Map(acks.map((a) => [a.handover_id, a.acknowledged_at]));
    const events: CustodyEvent[] = transitions.map((t) => ({
      asset_id: t.asset_id,
      at: t.created_at,
      holder: null,
    }));
    for (const h of handovers) {
      const at = ackAt.get(h.handover_id);
      if (at) events.push({ asset_id: h.asset_id, at, holder: { type: 'user', id: h.recipient_id } });
    }
    return events;
  }
}
