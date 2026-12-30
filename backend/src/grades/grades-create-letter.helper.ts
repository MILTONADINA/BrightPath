import type { PrismaService } from '../prisma/prisma.service';
import { resolveGradeRowOrganization } from './grades-row-organization.helper';

/**
 * The learner-school-aware create resolution (FR-016 / ADR-006): the row's
 * school leaf (from its class) and the letter lettered by THAT school's scale.
 * Unresolvable legacy classes stay NULL and fall back to tenant-wide systems.
 */
export async function resolveCreateRowScope(
  service: LetterGradeResolver,
  prisma: PrismaService,
  createDto: {
    tenant_id: string;
    class_id: string;
    letter_grade?: string | null;
  },
  percentage: number,
): Promise<{ organizationId: string | null; letterGrade: string }> {
  const organizationId = await resolveGradeRowOrganization(
    prisma,
    createDto.tenant_id,
    createDto.class_id,
  );
  const letterGrade = await resolveCreateLetterGrade(
    service,
    createDto,
    percentage,
    organizationId,
  );
  return { organizationId, letterGrade };
}

/**
 * The letter grade a POST /grades write should store.
 *
 * `grades-crud.service.create` computed it as
 * `this.calculateLetterGrade(percentage)` — with NO ranges argument — so the
 * helper skipped the tenant's configured bands and fell back to the hardcoded
 * A>=90 ladder. Every sibling write path passes ranges
 * (grades-update-data.helper, grades-import.helper, grades-grading.service);
 * create was the sole omission.
 *
 * It mattered because the stored value WINS on read: grades-student-stats
 * reads `letter_grade` first and only computes when it is null, so a school on
 * an A>=80 scale had its POSTed grades permanently recorded one band low.
 */
export interface LetterGradeResolver {
  loadGradeRanges(
    tenantId: string,
    organizationId: string | null,
  ): Promise<unknown>;
  calculateLetterGrade(percentage: number, gradeRanges?: unknown): string;
}

/**
 * `organizationId` is the school leaf of the row being written (ADR-006,
 * CTO-GRADE-SCALE-SCOPE-001): the scale is that school's, never a sibling's.
 */
export async function resolveCreateLetterGrade(
  service: LetterGradeResolver,
  createDto: { tenant_id: string; letter_grade?: string | null },
  percentage: number,
  organizationId: string | null,
): Promise<string> {
  // An explicit letter from the caller is authoritative and needs no ranges.
  if (createDto.letter_grade) return createDto.letter_grade;
  // `tenant_id` here is the guarded, caller-scoped value already resolved by
  // scopeAndAuthorizeGradeWrites — never a client-supplied tenant.
  const gradeRanges = await service.loadGradeRanges(
    createDto.tenant_id,
    organizationId,
  );
  return service.calculateLetterGrade(percentage, gradeRanges);
}
