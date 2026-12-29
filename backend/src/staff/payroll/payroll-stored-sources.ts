import { UnprocessableEntityException } from '@nestjs/common';
import type { PrismaService } from '../../prisma/prisma.service';
import {
  payrollCursorArgs,
  payrollIdCursor,
  readAllPayrollRows,
} from './payroll-complete-read.helper';
import { payrollDigest } from './payroll-digest';
import { payrollStoreIntegrity } from './payroll-errors';
import {
  PAYROLL_RULE_SET_UNAVAILABLE,
  type PayrollRuleSet,
  resolvePayrollRuleSet,
} from './payroll-policy';
import type { PayrollRunMember } from './payroll-run-context';
import { dateOnly, type PayrollRowScope } from './payroll-run-hydrate.helper';

export const PAYROLL_PAY_TERMS_UNAVAILABLE = 'payroll.pay_terms_unavailable';
export const PAYROLL_RULE_SET_AMBIGUOUS = 'payroll.rule_set_ambiguous';

export interface PayrollPeriod {
  periodStart: string;
  periodEnd: string;
}

/** The stored pay terms document; a missing figure stays missing (FR-013). */
interface PayTermsDocument {
  base?: { amount?: string | null; currency?: string | null };
  adjustments?: PayrollRunMember['adjustments'];
}

const approved = (row: { approved_by: unknown; approved_at: unknown }) =>
  Boolean(row.approved_by) && Boolean(row.approved_at);

function verified<T>(row: { document: unknown; content_digest: string }): T {
  if (payrollDigest(row.document) !== row.content_digest) {
    throw payrollStoreIntegrity();
  }
  return row.document as T;
}

/**
 * D29-STORED-FIGURES: every figure of a run is read here, from stored records
 * that carry an approver, under the tenant and school predicate. Nothing is
 * taken from a request and nothing is written.
 */
export class PayrollStoredSources {
  constructor(private readonly prisma: PrismaService) {}

  /** The one approved rule version in force for the whole period. */
  async ruleSet(
    scope: PayrollRowScope,
    period: PayrollPeriod,
  ): Promise<PayrollRuleSet> {
    // The school's own first; tenant-wide only by an explicit IS NULL.
    const school = await this.approvedRules(scope, scope.organizationId);
    const shared = await this.approvedRules(scope, null);
    const covers = (rs: PayrollRuleSet) =>
      rs.effectiveFrom <= period.periodStart &&
      (rs.effectiveTo === null || rs.effectiveTo >= period.periodEnd);
    const own = school.filter(covers);
    const covering = own.length > 0 ? own : shared.filter(covers);
    if (covering.length > 1) {
      throw new UnprocessableEntityException({
        code: PAYROLL_RULE_SET_AMBIGUOUS,
      });
    }
    const candidates = covering.length > 0 ? covering : [...school, ...shared];
    const resolved = resolvePayrollRuleSet(candidates, {
      organizationId: scope.organizationId,
      countryCode: candidates[0]?.countryCode ?? '',
      currency: candidates[0]?.currency ?? '',
      ...period,
    });
    if (!resolved.ok) {
      throw new UnprocessableEntityException({
        code: PAYROLL_RULE_SET_UNAVAILABLE,
        gaps: resolved.gaps,
        manualRecovery: resolved.manualRecovery,
      });
    }
    return resolved.ruleSet;
  }

  /**
   * Every approved pay terms version of the school touching the period, each
   * covering all of it; the freeze refuses a person who appears twice.
   */
  async members(
    scope: PayrollRowScope,
    period: PayrollPeriod,
  ): Promise<PayrollRunMember[]> {
    const start = dateOnly(period.periodStart);
    const end = dateOnly(period.periodEnd);
    const rows = await readAllPayrollRows(
      'payroll pay terms',
      (take, c) =>
        this.prisma.payroll_pay_terms.findMany({
          where: {
            tenant_id: scope.tenantId,
            organization_id: scope.organizationId,
            effective_from: { lte: end },
          },
          orderBy: { id: 'asc' },
          take,
          ...payrollCursorArgs(c),
        }),
      payrollIdCursor,
    );
    const inForce = rows.filter(
      (r) => approved(r) && (!r.effective_to || r.effective_to >= start),
    );
    // Two versions, or two spellings, of one person are refused by the freeze.
    const partial = inForce.some(
      (r) =>
        r.effective_from > start || (r.effective_to && r.effective_to < end),
    );
    if (partial) {
      throw new UnprocessableEntityException({
        code: PAYROLL_PAY_TERMS_UNAVAILABLE,
      });
    }
    return inForce.map((row) => {
      const terms = verified<PayTermsDocument>(row);
      return {
        employeeId: row.employee_id,
        employmentVersionId: row.employment_version_id,
        compensationVersionId: row.id,
        inputsDigest: row.content_digest,
        userId: null,
        // Absent stays undefined: the calculation refuses it, never a zero.
        base: {
          amount: (terms.base?.amount ?? undefined) as string,
          currency: (terms.base?.currency ?? undefined) as string,
        },
        adjustments: (terms.adjustments ?? []).map((a) => ({
          id: a.id,
          amount: (a.amount ?? undefined) as string,
          currency: (a.currency ?? undefined) as string,
        })),
      };
    });
  }

  private async approvedRules(
    scope: PayrollRowScope,
    organizationId: string | null,
  ): Promise<PayrollRuleSet[]> {
    const rows = await readAllPayrollRows(
      'payroll rule sets',
      (take, c) =>
        this.prisma.payroll_rule_sets.findMany({
          where: {
            tenant_id: scope.tenantId,
            organization_id: organizationId,
            status: 'APPROVED',
          },
          orderBy: { id: 'asc' },
          take,
          ...payrollCursorArgs(c),
        }),
      payrollIdCursor,
    );
    return rows.filter(approved).map((r) => verified<PayrollRuleSet>(r));
  }
}
