import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import {
  clampJourneyLimit,
  resolveJourneyScope,
  scopeWhere,
} from './asj-context.helper';
import {
  parseAsOf,
  registerState,
  type RegisterState,
} from './asj-reports.helper';
import { asOfStatuses } from './asj-reports-asof.helper';
import { loadCustodyEvents } from './asj-reports-custody-events.helper';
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
  if (before.length > 0)
    return { holder: before[before.length - 1].holder, source: 'JOURNEY' };
  if (own.length > 0) return { holder: null, source: 'UNKNOWN_AT_AS_OF' };
  return {
    holder: projected ? { type: 'staff', id: projected } : null,
    source: 'PROJECTION',
  };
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
    const scope = await resolveJourneyScope(
      this.prisma,
      actorId,
      'asset.report.view',
      query.organizationId,
    );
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
        where: {
          ...where,
          ...(query.cursor ? { id: { gt: query.cursor } } : {}),
        },
        select: CUSTODY_SELECT,
        orderBy: { id: 'asc' },
        take: take + 1,
      }),
      this.prisma.assets.count({ where }),
    ]);
    const page = rows.slice(0, take);
    const [statuses, events] = await Promise.all([
      asOfStatuses(this.prisma, scopeWhere(scope), page, asOf),
      loadCustodyEvents(
        this.prisma,
        scopeWhere(scope),
        page.map((r) => r.id),
      ),
    ]);
    const data: CustodyRow[] = page.map((row) => {
      const s = statuses.get(row.id);
      const { holder, source } = holderAtAsOf(
        events,
        row.id,
        row.assigned_to,
        asOf,
      );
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
    // Counted over THIS page (the portal says "on this page"); the cohort
    // size is cohort.total and meta.hasMore says further pages exist.
    const pageRowsWithMissingFields = data.filter(
      (r) => r.missing.length > 0,
    ).length;
    return {
      cohort: {
        organizationId: scope.organizationId,
        asOf: asOf.toISOString(),
        total,
      },
      completeness: {
        rowsWithMissingFields: pageRowsWithMissingFields,
        sourceVersion: 'assets.custody_version',
        locationSource: 'CURRENT_PROJECTION',
      },
      data,
      meta: {
        limit: take,
        hasMore,
        nextCursor: hasMore ? (page.at(-1)?.id ?? null) : null,
      },
    };
  }
}
