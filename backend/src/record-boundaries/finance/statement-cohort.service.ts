import { Injectable } from '@nestjs/common';
import type { ActorOrganizationScope } from '../../common/organization-scope.helper';
import {
  assertRowsMatchCurrencyTotals,
  getStudentStatementSnapshot,
} from '../../finance/finance-student-statement.helper';
import { PrismaService } from '../../prisma/prisma.service';
import {
  exportStatementCohort,
  pageStatementCohort,
  type StatementCohortSnapshot,
} from './statement-cohort.helper';
import type {
  RecordBoundaryStatementExportDto,
  RecordBoundaryStatementPageQueryDto,
} from './dto/finance-statement-cohort.dto';

/**
 * Paginated, filtered statement view and statement export of one as-of cohort
 * (FR-033, FR-034). Both read the complete tenant- and school-scoped snapshot
 * (getStudentStatementSnapshot carries the explicit tenant and organization
 * predicates) and project it; neither computes a total from a page.
 */
@Injectable()
export class RecordBoundaryStatementCohortService {
  constructor(private readonly prisma: PrismaService) {}

  private async snapshot(
    tenantId: string,
    studentId: string,
    scope: ActorOrganizationScope,
  ): Promise<StatementCohortSnapshot> {
    const snapshot = await getStudentStatementSnapshot(
      this.prisma,
      tenantId,
      studentId,
      scope,
    );
    const cohort = snapshot as unknown as StatementCohortSnapshot;
    // FR-033 / FR-034: the per-currency totals a page or export shows must be
    // exactly the totals of the rows of this cohort. A disagreement means the
    // aggregate and the row set did not read the same cohort; refuse rather
    // than publish two different answers for one as-of statement.
    assertRowsMatchCurrencyTotals(
      cohort.data.invoices as never,
      cohort.data.summary.byCurrency,
    );
    return cohort;
  }

  async page(
    tenantId: string,
    studentId: string,
    scope: ActorOrganizationScope,
    query: RecordBoundaryStatementPageQueryDto,
  ) {
    return pageStatementCohort(
      await this.snapshot(tenantId, studentId, scope),
      {
        kind: query.kind,
        after: query.after,
        limit: query.limit,
        cohortId: query.cohort_id,
        sourceVersion: query.source_version,
        currency: query.currency,
      },
    );
  }

  /**
   * Export of the same cohort. Statement export is an audited event: the export
   * is only returned after its audit row is written, so no export leaves the
   * backend unrecorded.
   */
  async export(
    actorId: string,
    tenantId: string,
    studentId: string,
    scope: ActorOrganizationScope,
    dto: RecordBoundaryStatementExportDto,
  ) {
    const result = exportStatementCohort(
      await this.snapshot(tenantId, studentId, scope),
      {
        cohortId: dto.cohort_id,
        sourceVersion: dto.source_version,
        currency: dto.currency,
      },
    );
    await this.prisma.audit_logs.create({
      data: {
        tenant_id: tenantId,
        user_id: actorId,
        action: 'STATEMENT_EXPORT',
        resource_type: 'StudentStatement',
        resource_id: studentId,
        changes: {
          intent_id: dto.intent_id,
          cohort_id: result.meta.cohortId,
          source_version: result.meta.sourceVersion,
          currency_filter: result.meta.currencyFilter,
          invoice_rows: result.data.invoices.length,
          payment_rows: result.data.payments.length,
        },
        status: 'success',
      },
    });
    return result;
  }
}
