import { Prisma } from '@prisma/client';
import {
  LEARNER_BATCH_ITEM_CODES,
  LEARNER_BATCH_OUTCOMES,
  LEARNER_STATUSES_PERMITTING_MEMBERSHIP,
} from './learner-batch.constants';
import type { Feature96LearnerBatchItemDto } from './dto/learner-batch-create.dto';

/**
 * FR-004 no-effect validation pass. Reads only; writes nothing to students or
 * enrolments. Each item gets an independent finding:
 *  - a later repeat of a learner number inside the batch is skipped_duplicate
 *    (first occurrence proceeds; a name-only match NEVER merges — FR-001);
 *  - a target (section/grade/year) outside the tenant + school is rejected;
 *  - an item without the minimum identity data (a school learner number and a
 *    name) is rejected; date of birth and sex are NOT required (FR-006, LB-08).
 * Every other item stays `pending` and is re-evaluated at its own commit.
 */
export interface LearnerBatchItemFinding {
  item_index: number;
  duplicate_of_index: number | null;
  validation_code: string | null;
  outcome: string;
  error_code: string | null;
}

export interface LearnerBatchValidationScope {
  tenantId: string;
  organizationId: string;
  academicYearId: string;
  learnerOnly?: boolean;
}

type ValidationReader = Pick<
  Prisma.TransactionClient,
  'students' | 'class_sections' | 'grade_levels' | 'academic_years'
>;

/**
 * Learner numbers compare exactly after trim, matching the database key
 * `students (tenant_id, admission_number)`; no case folding, so two distinct
 * numbers can never be merged.
 */
export function learnerNumberKey(value: string): string {
  return value.trim();
}

export async function validateLearnerBatchItems(
  prisma: ValidationReader,
  scope: LearnerBatchValidationScope,
  items: Feature96LearnerBatchItemDto[],
): Promise<LearnerBatchItemFinding[]> {
  const targets = scope.learnerOnly
    ? null
    : await loadValidTargets(prisma, scope, items);
  const existing = await loadExistingLearners(prisma, scope, items);
  const firstIndexByNumber = new Map<string, number>();

  return items.map((item, index) => {
    const key = learnerNumberKey(item.learner_number);
    if (!hasMinimumIdentity(item)) {
      return finding(
        index,
        null,
        LEARNER_BATCH_OUTCOMES.REJECTED,
        LEARNER_BATCH_ITEM_CODES.FIELDS_REQUIRED,
      );
    }
    const first = firstIndexByNumber.get(key);
    if (first !== undefined) {
      return finding(
        index,
        first,
        LEARNER_BATCH_OUTCOMES.SKIPPED_DUPLICATE,
        LEARNER_BATCH_ITEM_CODES.DUPLICATE_LEARNER_NUMBER,
      );
    }
    firstIndexByNumber.set(key, index);
    if (
      targets &&
      !targets.has(`${item.class_section_id}:${item.grade_level_id}`)
    ) {
      return finding(
        index,
        null,
        LEARNER_BATCH_OUTCOMES.REJECTED,
        LEARNER_BATCH_ITEM_CODES.TARGET_INVALID,
      );
    }
    const learner = existing.get(key);
    if (learner) {
      return !scope.learnerOnly &&
        LEARNER_STATUSES_PERMITTING_MEMBERSHIP.includes(learner)
        ? finding(index, null, LEARNER_BATCH_OUTCOMES.PENDING, null)
        : finding(
            index,
            null,
            LEARNER_BATCH_OUTCOMES.CONFLICTED,
            LEARNER_BATCH_ITEM_CODES.LEARNER_CONFLICT,
          );
    }
    return finding(index, null, LEARNER_BATCH_OUTCOMES.PENDING, null);
  });
}

/**
 * FR-006 minimum identity: a school learner number and a name. Date of birth
 * and sex are recorded only when they were supplied; the LB-08 matrix does not
 * require them, so their absence never refuses an item.
 */
function hasMinimumIdentity(item: Feature96LearnerBatchItemDto): boolean {
  return [item.learner_number, item.first_name, item.last_name].every(
    (value) => typeof value === 'string' && value.trim() !== '',
  );
}

function finding(
  item_index: number,
  duplicate_of_index: number | null,
  outcome: string,
  code: string | null,
): LearnerBatchItemFinding {
  const terminal = outcome !== LEARNER_BATCH_OUTCOMES.PENDING;
  return {
    item_index,
    duplicate_of_index,
    validation_code: code,
    outcome,
    error_code: terminal ? code : null,
  };
}

/**
 * Valid `section:grade` pairs: the section is active in the tenant, belongs to
 * the item's grade level and to the batch period (or is period-less), and the
 * grade level belongs to the batch school (or is a tenant-wide grade level).
 */
async function loadValidTargets(
  prisma: ValidationReader,
  scope: LearnerBatchValidationScope,
  items: Feature96LearnerBatchItemDto[],
): Promise<Set<string>> {
  const year = await prisma.academic_years.findFirst({
    where: { id: scope.academicYearId, tenant_id: scope.tenantId },
    select: { id: true },
  });
  if (!year) return new Set();
  const gradeIds = [
    ...new Set(
      items.flatMap((i) => (i.grade_level_id ? [i.grade_level_id] : [])),
    ),
  ];
  const sectionIds = [
    ...new Set(
      items.flatMap((i) => (i.class_section_id ? [i.class_section_id] : [])),
    ),
  ];
  const grades = await prisma.grade_levels.findMany({
    where: {
      id: { in: gradeIds },
      tenant_id: scope.tenantId,
      OR: [
        { organization_id: scope.organizationId },
        { organization_id: null },
      ],
    },
    select: { id: true },
    take: gradeIds.length,
  });
  const gradeSet = new Set(grades.map((g) => g.id));
  const sections = await prisma.class_sections.findMany({
    where: {
      id: { in: sectionIds },
      tenant_id: scope.tenantId,
      // INV-TENANCY-013: a section is this school's only through its class. A
      // tenant-wide grade level must not admit a sibling school's section, and
      // a section with no class belongs to no school and is refused.
      classes: {
        tenant_id: scope.tenantId,
        organization_id: scope.organizationId,
      },
      is_active: true,
      // FR-016.a: a section derived from a cohort takes memberships only.
      source_cohort_key: null,
      grade_level_id: { in: [...gradeSet] },
      OR: [
        { academic_year_id: scope.academicYearId },
        { academic_year_id: null },
      ],
    },
    select: { id: true, grade_level_id: true },
    take: sectionIds.length,
  });
  return new Set(sections.map((s) => `${s.id}:${s.grade_level_id}`));
}

/**
 * Existing learners keyed by learner number → status a membership would see.
 * Validation observes only this school's numbers (SEC-070). A tenant-wide
 * uniqueness collision is decided at commit, never disclosed by this read-only
 * preview. Pending is not a promise that a subsequent create will succeed.
 */
async function loadExistingLearners(
  prisma: ValidationReader,
  scope: LearnerBatchValidationScope,
  items: Feature96LearnerBatchItemDto[],
): Promise<Map<string, string>> {
  const numbers = [
    ...new Set(items.map((i) => learnerNumberKey(i.learner_number))),
  ];
  const rows = await prisma.students.findMany({
    where: {
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      admission_number: { in: numbers },
    },
    select: {
      admission_number: true,
      current_status: true,
      organization_id: true,
      deleted_at: true,
    },
    // Bounded: the tenant-wide unique key yields at most one row per number.
    take: numbers.length,
  });
  return new Map(
    rows.map((r) => [
      learnerNumberKey(r.admission_number),
      r.organization_id === scope.organizationId && r.deleted_at === null
        ? r.current_status
        : 'unavailable',
    ]),
  );
}
