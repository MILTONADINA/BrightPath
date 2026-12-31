import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { createHash } from 'node:crypto';
import { readCompleteSet } from '../../common/complete-read.helper';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import type { ActorOrganizationScope } from '../../common/organization-scope.helper';
import { ENROLLED_STATUSES } from '../../students/enrollment-status';
import {
  FINANCE_CURRENCY_PATTERN,
  FINANCE_EXACT_MONEY_PATTERN,
} from '../finance-collection-intent.helper';
import {
  billableMemberships,
  feeRoster,
  unspokenFor,
  withdrawnStillEnrolled,
} from '../../enrolment-read/fee-roster.helper';
import { excludingSuperseded } from '../../enrolment-read/superseded.helper';

type Tx = Prisma.TransactionClient;

/** Roster planning scale is 1,500 learners; a larger cohort is refused, never cut. */
const COHORT_CEILING = 5_000;

export interface FrozenFeeLine {
  fee_structure_id: string | null;
  fee_item_id: string | null;
  name: string;
  amount: string;
}

export interface PublishedVersion {
  id: string;
  organizationId: string;
  academicYearId: string;
  cohortGradeLevelId: string | null;
  cohortAllGrades: boolean;
  currency: string | null;
  dueRule: string | null;
  dueOffset: number | null;
  lines: FrozenFeeLine[];
}

function unpublished(message: string): DomainException {
  return new DomainException(
    ErrorCode.FINANCE_FEE_VERSION_UNPUBLISHED,
    message,
  );
}

function parseLines(raw: Prisma.JsonValue): FrozenFeeLine[] {
  if (!Array.isArray(raw) || raw.length === 0) {
    throw unpublished('The fee-policy version has no frozen fee lines');
  }
  return raw.map((entry) => {
    const line = (entry ?? {}) as Record<string, unknown>;
    const amount = typeof line.amount === 'string' ? line.amount : '';
    const name = typeof line.name === 'string' ? line.name.trim() : '';
    if (!FINANCE_EXACT_MONEY_PATTERN.test(amount) || !name) {
      throw unpublished('A frozen fee line has no exact amount or name');
    }
    return {
      fee_structure_id:
        typeof line.fee_structure_id === 'string'
          ? line.fee_structure_id
          : null,
      fee_item_id:
        typeof line.fee_item_id === 'string' ? line.fee_item_id : null,
      name,
      amount,
    };
  });
}

/**
 * Load the frozen version in the caller's schools. Only a `published` row of
 * one ADR-006 leaf school can issue; a draft, or a tenant-wide row, never
 * does (BP-BLUEPRINT-0251-R02-AC-001). Invoicing consumes this row as is and
 * never republishes it.
 */
export async function loadPublishedVersion(
  tx: Tx,
  tenantId: string,
  scope: ActorOrganizationScope,
  versionId: string,
): Promise<PublishedVersion> {
  const row = await tx.fee_policy_versions.findFirst({
    where: {
      id: versionId,
      tenant_id: tenantId,
      organization_id: { in: scope.organizationIds },
    },
  });
  if (!row || !row.organization_id) {
    throw new NotFoundException('Fee-policy version not found');
  }
  if (row.status !== 'published' || row.version_no === null) {
    throw unpublished('Only a published fee-policy version can issue');
  }
  if ((row.cohort_grade_level_id !== null) === row.cohort_all_grades) {
    throw unpublished('The fee-policy version has an ambiguous cohort');
  }
  return {
    id: row.id,
    organizationId: row.organization_id,
    academicYearId: row.academic_year_id,
    cohortGradeLevelId: row.cohort_grade_level_id,
    cohortAllGrades: row.cohort_all_grades,
    currency:
      row.currency && FINANCE_CURRENCY_PATTERN.test(row.currency)
        ? row.currency
        : null,
    dueRule: row.due_rule,
    dueOffset: row.due_offset,
    lines: parseLines(row.lines),
  };
}

function addDays(isoDate: string, days: number): string {
  const at = new Date(`${isoDate}T00:00:00.000Z`);
  at.setUTCDate(at.getUTCDate() + days);
  return at.toISOString().slice(0, 10);
}

/**
 * The due date from the frozen due rule, on the school-local issue date.
 * `days_after_issue` adds whole days; `day_of_month` is the first calendar
 * day on or after issue whose day-of-month is the offset (a month without
 * that day is skipped, never clamped). An unusable rule refuses the batch.
 */
export function computeDueDate(
  issueDate: string,
  rule: string | null,
  offset: number | null,
): string {
  if (rule === 'days_after_issue' && offset && offset >= 1 && offset <= 366) {
    return addDays(issueDate, offset);
  }
  if (rule === 'day_of_month' && offset && offset >= 1 && offset <= 31) {
    for (let step = 0; step <= 400; step += 1) {
      const candidate = addDays(issueDate, step);
      if (Number(candidate.slice(8, 10)) === offset) return candidate; // justified: two-digit day-of-month compared with the due-rule day
    }
  }
  throw unpublished('The fee-policy version has no usable due rule');
}

export interface CohortMember {
  student_id: string;
  enrollment_id: string | null;
}

/** The legacy rows a run of this version and term reads as enrolled. */
export function legacyCohortWhere(
  tenantId: string,
  version: PublishedVersion,
  termId: string | null,
): Prisma.student_enrollmentsWhereInput {
  return {
    tenant_id: tenantId,
    academic_year_id: version.academicYearId,
    ...(termId ? { term_id: termId } : {}),
    ...(version.cohortAllGrades
      ? {}
      : { grade_level_id: version.cohortGradeLevelId ?? undefined }),
    status: { in: ENROLLED_STATUSES },
    deleted_at: null,
    students: {
      tenant_id: tenantId,
      organization_id: version.organizationId,
      deleted_at: null,
    },
  };
}

/**
 * Freeze the cohort at capture: the live enrolments of the version's school,
 * year, optional term and cohort grade. A learner with more than one matching
 * enrolment is captured without one, so issuance refuses it as stale instead
 * of guessing (no first-relationship substitution).
 */
export async function captureCohort(
  tx: Tx,
  tenantId: string,
  version: PublishedVersion,
  termId: string | null,
): Promise<CohortMember[]> {
  const members = await feeRoster(tx, {
    tenantId,
    organizationId: version.organizationId,
    academicYearId: version.academicYearId,
    gradeLevelId: version.cohortAllGrades ? null : version.cohortGradeLevelId,
    termId,
  });
  const legacy = legacyCohortWhere(tenantId, version, termId);
  const rows = await readCompleteSet(
    'obligation cohort enrolments',
    (take, cursorId) =>
      tx.student_enrollments.findMany({
        // The tenant is stated at the call as well as inside `legacy`, where the
        // FR-001 scope sweep reads it.
        where: {
          ...excludingSuperseded(legacy, members.superseded),
          tenant_id: tenantId,
        },
        select: { id: true, student_id: true },
        orderBy: { id: 'asc' },
        take,
        ...(cursorId ? { cursor: { id: cursorId }, skip: 1 } : {}),
      }),
    { pageSize: 500, ceiling: COHORT_CEILING },
  );
  const byStudent = new Map<string, string[]>();
  for (const row of rows) {
    const list = byStudent.get(row.student_id) ?? [];
    list.push(row.id);
    byStudent.set(row.student_id, list);
  }
  // A superseded learner-year has no legacy row above, so no learner is in
  // both maps and each is captured once.
  const captured: CohortMember[] = [
    ...[...byStudent.entries()].map(([student_id, ids]) => ({
      student_id,
      enrollment_id: ids.length === 1 ? ids[0] : null,
    })),
    ...[...billableMemberships(members.placed)].map(([student_id, id]) => ({
      student_id,
      enrollment_id: id,
    })),
  ];
  // Withdrawn members whose legacy row still says enrolled: listed, so issue
  // records why they are not billed.
  const withdrawn = await withdrawnStillEnrolled(tx, legacy, members.withdrawn);
  captured.push(
    ...[...withdrawn].map(([student_id, enrollment_id]) => ({
      student_id,
      enrollment_id,
    })),
  );
  // Members no section can be named for and no legacy row speaks for: captured
  // with no enrolment, so issue records a visible refusal for each.
  const unplaced = await unspokenFor(
    tx,
    {
      tenantId,
      organizationId: version.organizationId,
      academicYearId: version.academicYearId,
    },
    members.unplaced,
    new Set(captured.map((m) => m.student_id)),
  );
  return [
    ...captured,
    ...unplaced.map((student_id) => ({ student_id, enrollment_id: null })),
  ].sort((a, b) => a.student_id.localeCompare(b.student_id));
}

export function cohortDigest(members: readonly CohortMember[]): string {
  return createHash('sha256')
    .update(JSON.stringify(members.map((m) => [m.student_id, m.enrollment_id])))
    .digest('hex');
}

/** Deterministic per-item intent id: one batch and one learner, one id. */
export function itemIntentId(batchId: string, studentId: string): string {
  const hex = createHash('sha256')
    .update(`finance.obligation.item:${batchId}:${studentId}`)
    .digest('hex');
  const variant = ((parseInt(hex[16], 16) & 0x3) | 0x8).toString(16);
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    `5${hex.slice(13, 16)}`,
    `${variant}${hex.slice(17, 20)}`,
    hex.slice(20, 32),
  ].join('-');
}

/** Exact total of one currency's frozen lines; never a float. */
export function linesTotal(lines: readonly FrozenFeeLine[]): Prisma.Decimal {
  return lines.reduce(
    (sum, line) => sum.plus(new Prisma.Decimal(line.amount)),
    new Prisma.Decimal(0),
  );
}
