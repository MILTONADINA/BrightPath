import { Injectable } from '@nestjs/common';
import { Prisma, type finance_exports } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { FinanceAdjustmentsPrincipal } from './finance-adjustments-admission.guard';
import {
  FinanceAdjustmentsExportResponseDto,
  FinanceAdjustmentsExportSnapshotDto,
  FinanceAdjustmentsGenerateExportDto,
} from './dto/finance-adjustments-report.dto';
import { FinanceAdjustmentsIntentOnlyDto } from './dto/finance-adjustments-policy.dto';
import {
  commitOnce,
  semanticDigest,
  writeFinanceAdjustmentsAudit,
} from './finance-adjustments-intent.helper';
import { leafWhere, notInScope } from './finance-adjustments-scope.helper';
import {
  projectCohort,
  settlementCohortWhere,
  type CohortProjection,
} from './finance-report-projection.helper';
import { resolveAsOf, toReportRow } from './finance-reports.service';

/** Largest cohort snapshotted; a larger cohort is refused, never truncated. */
export const FINANCE_EXPORT_MAX_ROWS = 5000;
/** Lifetime of the one-purpose download capability (provisional, see open questions). */
export const FINANCE_EXPORT_CAPABILITY_TTL_MS = 15 * 60 * 1000;
export const FINANCE_EXPORT_DISCLOSURE =
  'Downloaded bytes cannot be recalled. Revocation stops new downloads only.';

/**
 * BP-FIN-EXPORT-001 (FR-020, US-18.4). The export is a stable snapshot of one
 * complete as-of cohort; retrieval revalidates authority (guard), expiry and
 * revocation on every request.
 */
@Injectable()
export class FinanceExportsService {
  constructor(private readonly prisma: PrismaService) {}

  async generate(
    p: FinanceAdjustmentsPrincipal,
    dto: FinanceAdjustmentsGenerateExportDto,
  ): Promise<FinanceAdjustmentsExportResponseDto> {
    const asOf = resolveAsOf(dto.as_of, undefined);
    const digest = semanticDigest(p, dto);
    const find = () =>
      this.prisma.finance_exports.findFirst({
        where: { ...leafWhere(p), intent_id: dto.intent_id },
      });
    const { fact, replayed } = await commitOnce(digest, find, () =>
      this.prisma.$transaction(
        async (tx) => {
          const filter = { asOf };
          const projection = await projectCohort(tx, p, filter);
          if (projection.settlement_count > FINANCE_EXPORT_MAX_ROWS) {
            throw new DomainException(
              ErrorCode.FINANCE_EXPORT_TOO_LARGE,
              'Cohort exceeds the export limit',
            );
          }
          const rows = await tx.ledger_settlements.findMany({
            where: settlementCohortWhere(p, filter),
            orderBy: { id: 'asc' },
            take: FINANCE_EXPORT_MAX_ROWS + 1,
          });
          // The projection's count is a separate statement; this read must
          // never snapshot a prefix, so a row past the limit refuses instead.
          if (rows.length >= FINANCE_EXPORT_MAX_ROWS + 1) {
            throw new DomainException(
              ErrorCode.FINANCE_EXPORT_TOO_LARGE,
              'Cohort exceeds the export limit',
            );
          }
          const rowCount = rows.length;
          const snapshot = { projection, rows: rows.map(toReportRow) };
          const row = await tx.finance_exports.create({
            data: {
              ...leafWhere(p),
              kind: dto.kind,
              as_of: asOf,
              cohort_digest: projection.cohort_digest,
              row_count: rowCount,
              purpose: dto.purpose,
              snapshot: snapshot as unknown as Prisma.InputJsonValue,
              download_expires_at: new Date(
                Date.now() + FINANCE_EXPORT_CAPABILITY_TTL_MS,
              ),
              created_by: p.actorId,
              intent_id: dto.intent_id,
              request_digest: digest,
            },
          });
          await writeFinanceAdjustmentsAudit(
            tx,
            p,
            'finance.export.generated',
            'finance_export',
            row.id,
            dto.intent_id,
          );
          return row;
        },
        { isolationLevel: 'RepeatableRead' },
      ),
    );
    return this.toResponse(fact, replayed);
  }

  async retrieve(
    p: FinanceAdjustmentsPrincipal,
    id: string,
  ): Promise<FinanceAdjustmentsExportSnapshotDto> {
    const row = await this.prisma.finance_exports.findFirst({
      where: { id, ...leafWhere(p) },
    });
    if (!row || exportState(row) !== 'ready') throw notInScope();
    await this.prisma.$transaction(async (tx) => {
      await writeFinanceAdjustmentsAudit(
        tx,
        p,
        'finance.export.downloaded',
        'finance_export',
        row.id,
        row.intent_id,
      );
    });
    const snap = row.snapshot as unknown as {
      projection: CohortProjection;
      rows: FinanceAdjustmentsExportSnapshotDto['rows'];
    };
    return {
      ...this.toResponse(row, false),
      currency_groups: snap.projection.currency_groups,
      rows: snap.rows,
    };
  }

  async revoke(
    p: FinanceAdjustmentsPrincipal,
    id: string,
    dto: FinanceAdjustmentsIntentOnlyDto,
  ): Promise<FinanceAdjustmentsExportResponseDto> {
    await this.prisma.$transaction(async (tx) => {
      const row = await tx.finance_exports.findFirst({
        where: { id, ...leafWhere(p) },
        select: { id: true },
      });
      if (!row) throw notInScope();
      const res = await tx.finance_exports.updateMany({
        where: { id, ...leafWhere(p), revoked_at: null },
        data: { revoked_at: new Date(), revoked_by: p.actorId },
      });
      if (res.count === 1) {
        await writeFinanceAdjustmentsAudit(
          tx,
          p,
          'finance.export.revoked',
          'finance_export',
          id,
          dto.intent_id,
        );
      }
    });
    const row = await this.prisma.finance_exports.findFirst({
      where: { id, ...leafWhere(p) },
    });
    if (!row) throw notInScope();
    return this.toResponse(row, false);
  }

  private toResponse(
    row: finance_exports,
    replayed: boolean,
  ): FinanceAdjustmentsExportResponseDto {
    return {
      id: row.id,
      state: exportState(row),
      as_of: row.as_of.toISOString(),
      cohort_digest: row.cohort_digest,
      row_count: row.row_count,
      download_expires_at: row.download_expires_at.toISOString(),
      disclosure: FINANCE_EXPORT_DISCLOSURE,
      replayed,
    };
  }
}

export function exportState(
  row: { revoked_at: Date | null; download_expires_at: Date },
  now = new Date(),
): 'ready' | 'expired' | 'revoked' {
  if (row.revoked_at) return 'revoked';
  return row.download_expires_at.getTime() <= now.getTime()
    ? 'expired'
    : 'ready';
}
