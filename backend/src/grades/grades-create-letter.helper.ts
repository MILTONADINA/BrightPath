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
  loadGradeRanges(tenantId: string): Promise<unknown>;
  calculateLetterGrade(percentage: number, gradeRanges?: unknown): string;
}

export async function resolveCreateLetterGrade(
  service: LetterGradeResolver,
  createDto: { tenant_id: string; letter_grade?: string | null },
  percentage: number,
): Promise<string> {
  // An explicit letter from the caller is authoritative and needs no ranges.
  if (createDto.letter_grade) return createDto.letter_grade;
  // `tenant_id` here is the guarded, caller-scoped value already resolved by
  // scopeAndAuthorizeGradeWrites — never a client-supplied tenant.
  const gradeRanges = await service.loadGradeRanges(createDto.tenant_id);
  return service.calculateLetterGrade(percentage, gradeRanges);
}
