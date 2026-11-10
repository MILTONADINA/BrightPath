import { BadRequestException, ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import type { FeePolicyLine } from './fee-policy-publish.helper';

const LINE_AMOUNT = /^\d+\.\d{2}$/;

/**
 * Reads the lines frozen into a published version (snapshotFeeLines). An
 * unreadable line fails closed: nothing is issued from a version we cannot price.
 */
export function readFrozenFeeLines(raw: unknown): FeePolicyLine[] {
  if (!Array.isArray(raw) || raw.length === 0) {
    throw new ConflictException('Fee policy version has no readable fee lines');
  }
  return raw.map((entry) => {
    const line = entry as Record<string, unknown> | null;
    if (
      line === null ||
      typeof line !== 'object' ||
      typeof line.fee_structure_id !== 'string' ||
      typeof line.name !== 'string' ||
      typeof line.category !== 'string' ||
      typeof line.amount !== 'string' ||
      !LINE_AMOUNT.test(line.amount)
    ) {
      throw new ConflictException(
        'Fee policy version has an unreadable fee line',
      );
    }
    return {
      fee_structure_id: line.fee_structure_id,
      name: line.name,
      category: line.category,
      amount: line.amount,
    };
  });
}

/** Exact sum of the frozen amounts (decimal strings, never floats). */
export function sumFeeLines(lines: FeePolicyLine[]): Prisma.Decimal {
  return lines.reduce(
    (sum, line) => sum.plus(new Prisma.Decimal(line.amount)),
    new Prisma.Decimal(0),
  );
}

/** The cohort is exactly one grade level or every grade (publish-time invariant). */
export function cohortIncludes(
  version: {
    cohort_all_grades: boolean;
    cohort_grade_level_id: string | null;
  },
  gradeLevelId: string | null,
): boolean {
  if (version.cohort_all_grades) return true;
  return (
    gradeLevelId !== null && gradeLevelId === version.cohort_grade_level_id
  );
}

function lastDayOfMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

function isoDate(year: number, month: number, day: number): string {
  return [
    String(year).padStart(4, '0'),
    String(month).padStart(2, '0'),
    String(day).padStart(2, '0'),
  ].join('-');
}

/**
 * Due date for an invoice issued on `issueDate` (YYYY-MM-DD).
 * days_after_issue: issue date plus the offset in days.
 * day_of_month: the offset day of the issue month when it is still ahead of
 * (or on) the issue date, otherwise the same day in the following month; an
 * offset past the month end is clamped to that month's last day.
 */
export function issueDueDate(
  rule: string,
  offset: number,
  issueDate: string,
): string {
  const [year, month, day] = issueDate.split('-').map(Number);
  if (rule === 'days_after_issue') {
    const shifted = Date.UTC(year, month - 1, day) + offset * 86_400_000;
    return new Date(shifted).toISOString().slice(0, 10);
  }
  if (rule !== 'day_of_month') {
    throw new BadRequestException('Fee policy due rule is not supported');
  }
  const thisMonth = isoDate(
    year,
    month,
    Math.min(offset, lastDayOfMonth(year, month)),
  );
  if (thisMonth >= issueDate) return thisMonth;
  const nextYear = month === 12 ? year + 1 : year;
  const nextMonth = month === 12 ? 1 : month + 1;
  return isoDate(
    nextYear,
    nextMonth,
    Math.min(offset, lastDayOfMonth(nextYear, nextMonth)),
  );
}

/** Students are reachable only in the caller's schools (tenant-wide: no school predicate). */
export function studentOrganizationWhere(
  scope: ActorOrganizationScope | undefined,
): { organization_id?: { in: string[] } } {
  if (!scope || scope.tenantWide) return {};
  return { organization_id: { in: scope.organizationIds } };
}

/** A new invoice number, unique per tenant by construction of the random suffix. */
export function issuedInvoiceNumber(issueDate: string, suffix: string): string {
  return `FP-${issueDate.replace(/-/g, '')}-${suffix.slice(0, 8).toUpperCase()}`;
}
