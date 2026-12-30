import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { FinanceAdjustmentsPrincipal } from './finance-adjustments-admission.guard';
import {
  FinanceAdjustmentsReportQueryDto,
  FinanceAdjustmentsReportResponseDto,
  FinanceAdjustmentsReportRowDto,
  ReportKind,
} from './dto/finance-adjustments-report.dto';
import { boundedLimit } from './finance-adjustments-scope.helper';
import { ledgerMoney } from './finance-adjustments-money.helper';
import {
  CohortFilter,
  projectCohort,
  settlementCohortWhere,
} from './finance-report-projection.helper';

/** Resolve the cohort as-of time; a cursor without its as-of is refused. */
export function resolveAsOf(
  asOf: string | undefined,
  after: string | undefined,
  now = new Date(),
): Date {
  if (!asOf) {
    if (after) {
      throw new DomainException(
        ErrorCode.FINANCE_COHORT_REQUIRED,
        'A cursor must carry the as_of of its cohort',
      );
    }
    return now;
  }
  const t = new Date(asOf);
  if (Number.isNaN(t.getTime()) || t.getTime() > now.getTime()) {
    throw new DomainException(
      ErrorCode.FINANCE_COHORT_REQUIRED,
      'as_of must be a past instant',
    );
  }
  return t;
}

/**
 * BP-FIN-VIEW-001 (FR-022, US-18.3). One authorized projection: complete
 * as-of totals by currency plus one keyset page of the same cohort.
 */
@Injectable()
export class FinanceReportsService {
  constructor(private readonly prisma: PrismaService) {}

  async view(
    p: FinanceAdjustmentsPrincipal,
    _kind: ReportKind,
    q: FinanceAdjustmentsReportQueryDto,
  ): Promise<FinanceAdjustmentsReportResponseDto> {
    const filter: CohortFilter = {
      asOf: resolveAsOf(q.as_of, q.after),
      payerRef: q.payer_ref,
      payerText: q.payer_text,
      studentId: q.student_id,
    };
    const limit = boundedLimit(q.limit);
    return this.prisma.$transaction(
      async (tx) => {
        const projection = await projectCohort(tx, p, filter);
        const page = await tx.ledger_settlements.findMany({
          where: {
            ...settlementCohortWhere(p, filter),
            ...(q.after ? { id: { gt: q.after } } : {}),
          },
          orderBy: { id: 'asc' },
          take: limit + 1,
        });
        const rows = page.slice(0, limit).map(toReportRow);
        return {
          ...projection,
          rows,
          pagination: 'SNAPSHOT' as const,
          next_cursor:
            page.length > limit ? rows[rows.length - 1].settlement_id : null,
          completeness: 'COMPLETE' as const,
        };
      },
      { isolationLevel: 'RepeatableRead' },
    );
  }
}

export function toReportRow(row: {
  id: string;
  kind: string;
  reference: string;
  payer_ref: string | null;
  payer_text: string | null;
  captured_on: Date;
  amount_minor: bigint;
  currency: string;
}): FinanceAdjustmentsReportRowDto {
  return {
    settlement_id: row.id,
    kind: row.kind,
    reference: row.reference,
    payer_ref: row.payer_ref,
    payer_text: row.payer_text,
    captured_on: row.captured_on.toISOString().slice(0, 10),
    money: ledgerMoney(row.amount_minor, row.currency),
  };
}
