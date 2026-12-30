import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import {
  clampJourneyLimit,
  resolveJourneyScope,
  scopeWhere,
} from './asj-context.helper';
import {
  partitionByCurrency,
  registerRow,
  VALUATION_POLICY_STATUS,
} from './asj-reports.helper';
import { asOfStatuses } from './asj-reports-asof.helper';
import { REGISTER_SELECT, reportCohort } from './asj-reports-cohort.helper';
import { assertReportFieldsAuthorized } from './asj-reports-identity.helper';
import { stockReport } from './asj-reports-stock.helper';
import type { AssetJourneyReportQueryDto } from './dto/asj-reports.dto';

/** FR-010 / US-58.5: exact-cohort register and per-currency valuation. */
@Injectable()
export class AssetJourneyReportsService {
  constructor(private readonly prisma: PrismaService) {}

  async register(actorId: string, query: AssetJourneyReportQueryDto) {
    const { scope, asOf, where } = await reportCohort(
      this.prisma,
      actorId,
      query,
    );
    const take = clampJourneyLimit(query.limit);
    const [rows, total] = await Promise.all([
      this.prisma.assets.findMany({
        where: {
          ...where,
          ...(query.cursor ? { id: { gt: query.cursor } } : {}),
        },
        select: REGISTER_SELECT,
        orderBy: { id: 'asc' },
        take: take + 1,
      }),
      this.prisma.assets.count({ where }),
    ]);
    const page = rows.slice(0, take);
    const statuses = await asOfStatuses(
      this.prisma,
      scopeWhere(scope),
      page,
      asOf,
    );
    const data = page.map((row) => {
      const s = statuses.get(row.id);
      return registerRow(
        { ...row, status: s?.status ?? row.status },
        s?.outOfService ?? false,
      );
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
      },
      data,
      meta: {
        limit: take,
        hasMore,
        nextCursor: hasMore ? (page.at(-1)?.id ?? null) : null,
      },
    };
  }

  async valuation(actorId: string, query: AssetJourneyReportQueryDto) {
    const { scope, asOf, where } = await reportCohort(
      this.prisma,
      actorId,
      query,
    );
    const currencyWhere = query.currency
      ? { purchase_currency: query.currency }
      : {};
    const groups = await this.prisma.assets.groupBy({
      by: ['purchase_currency'],
      where: { ...where, ...currencyWhere },
      _count: { _all: true },
      _sum: { purchase_price: true },
      orderBy: { purchase_currency: 'asc' },
      take: 200,
    });
    const { partitions, currencyMissingCount } = partitionByCurrency(groups);
    return {
      cohort: {
        organizationId: scope.organizationId,
        asOf: asOf.toISOString(),
      },
      valuationStatus: VALUATION_POLICY_STATUS,
      basis: 'RECORDED_PURCHASE_COST',
      partitions,
      completeness: { currencyMissingCount },
    };
  }

  /** Open faults and out-of-service controls (maintenance cohort). */
  async maintenance(actorId: string, query: AssetJourneyReportQueryDto) {
    assertReportFieldsAuthorized(query.fields);
    const scope = await resolveJourneyScope(
      this.prisma,
      actorId,
      'asset.report.view',
      query.organizationId,
    );
    const take = clampJourneyLimit(query.limit);
    const rows = await this.prisma.maintenance_out_of_service.findMany({
      where: {
        ...scopeWhere(scope),
        state: 'ACTIVE',
        ...(query.cursor ? { id: { gt: query.cursor } } : {}),
      },
      orderBy: { id: 'asc' },
      take: take + 1,
    });
    const hasMore = rows.length > take;
    const data = rows.slice(0, take);
    return {
      data,
      meta: {
        limit: take,
        hasMore,
        nextCursor: hasMore ? (data.at(-1)?.id ?? null) : null,
      },
    };
  }

  /** Missing-asset investigation cohort: applied LOST transitions. */
  async missing(actorId: string, query: AssetJourneyReportQueryDto) {
    assertReportFieldsAuthorized(query.fields);
    const scope = await resolveJourneyScope(
      this.prisma,
      actorId,
      'asset.report.view',
      query.organizationId,
    );
    const take = clampJourneyLimit(query.limit);
    const rows = await this.prisma.asset_assignment_transitions.findMany({
      where: {
        ...scopeWhere(scope),
        kind: 'LOST',
        outcome: 'APPLIED',
        ...(query.cursor ? { id: { gt: query.cursor } } : {}),
      },
      select: {
        id: true,
        asset_id: true,
        from_holder_id: true,
        created_at: true,
        base_custody_version: true,
      },
      orderBy: { id: 'asc' },
      take: take + 1,
    });
    const hasMore = rows.length > take;
    const data = rows.slice(0, take);
    return {
      data,
      meta: {
        limit: take,
        hasMore,
        nextCursor: hasMore ? (data.at(-1)?.id ?? null) : null,
      },
    };
  }

  /** FR-010 stock/lot/expiry/reservation/variance report from the ledger. */
  stock(actorId: string, query: AssetJourneyReportQueryDto) {
    return stockReport(this.prisma, actorId, query);
  }
}
