import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateGradeDto } from './dto/create-grade.dto';
import {
  GradeRange,
  calculateLetterGrade,
  loadGradeRanges,
} from './grades-scale.helper';
import { exactPercentage } from './grades-max-exact.helper';

/**
 * The grade scale of each (tenant, school) pair in a bulk batch, loaded once per
 * pair rather than once per row (ADR-006, CTO-GRADE-SCALE-SCOPE-001). A row is
 * lettered by its own class's school; `organizationBySection` maps each class
 * section to that school leaf (null when unresolvable = tenant-wide only).
 */
export async function loadBatchGradeRanges(
  prisma: PrismaService,
  dtos: CreateGradeDto[],
  organizationBySection: Map<string, string | null>,
): Promise<(dto: CreateGradeDto) => GradeRange[] | null> {
  const pairs = new Map<
    string,
    { tenantId: string; organizationId: string | null }
  >();
  for (const dto of dtos) {
    const organizationId = organizationBySection.get(dto.class_id) ?? null;
    pairs.set(batchScaleKey(dto.tenant_id, organizationId), {
      tenantId: dto.tenant_id,
      organizationId,
    });
  }
  const entries = await Promise.all(
    [...pairs].map(
      async ([key, { tenantId, organizationId }]) =>
        [key, await loadGradeRanges(prisma, tenantId, organizationId)] as const,
    ),
  );
  const scales = new Map(entries);
  return (dto) =>
    scales.get(
      batchScaleKey(
        dto.tenant_id,
        organizationBySection.get(dto.class_id) ?? null,
      ),
    ) ?? null;
}

function batchScaleKey(
  tenantId: string,
  organizationId: string | null,
): string {
  return `${tenantId}|${organizationId ?? ''}`;
}

/**
 * Upsert one bulk grade row inside the caller's transaction.
 *
 * Derived fields (letter, points) are recomputed on every write from the
 * SERVER max and the tenant scale, so a re-save never keeps the letter or
 * points of the marks it replaced. An explicit letter/points from the caller
 * is stored as given; omitted points are stored as null.
 *
 * Only unverified or soft-deleted rows reach this write: the caller runs
 * assertNoVerifiedGradeInBatch first, in the same Serializable transaction.
 */
export function upsertBulkGradeRow(
  tx: Prisma.TransactionClient,
  dto: CreateGradeDto,
  opts: {
    userId: string;
    now: Date;
    /** Legacy integer mirror, dual-written to grades.max_marks. */
    maxMarks: number;
    /** FR-006: the locked assessment's exact maximum (authority); null for an ad-hoc maximum. */
    maxMarksExact?: Prisma.Decimal | null;
    /** FR-016: the school leaf of this row's owning class (null when unresolvable). */
    organizationId?: string | null;
    ranges: GradeRange[] | null;
  },
) {
  const { userId, now, maxMarks, ranges } = opts;
  // FR-006: the percentage is computed in Decimal against the exact maximum. Only the legacy
  // letter-scale lookup (which takes a number) receives the converted result.
  const maxMarksExact = opts.maxMarksExact ?? null;
  const percentage = maxMarksExact
    ? exactPercentage(dto.marks_obtained, maxMarksExact).toNumber()
    : maxMarks > 0
      ? (dto.marks_obtained / maxMarks) * 100
      : 0;
  const letter = dto.letter_grade ?? calculateLetterGrade(percentage, ranges);
  // Points are stored as supplied, or null, exactly as the create path stores
  // them; readers derive points from the letter when the column is null.
  const points = dto.points ?? null;
  return tx.grades.upsert({
    where: {
      student_id_subject_id_assessment_id_term_id: {
        student_id: dto.student_id,
        subject_id: dto.subject_id,
        assessment_id: dto.assessment_id,
        term_id: dto.term_id,
      },
      // The unique key has no tenant column. Without tenant_id here, a row with
      // the same key owned by another tenant matches and is overwritten. With
      // it, that row does not match, and the create fails on the unique key.
      tenant_id: dto.tenant_id,
    },
    create: {
      tenant_id: dto.tenant_id,
      // FR-016: the created row carries its owning class's school leaf.
      organization_id: opts.organizationId ?? null,
      student_id: dto.student_id,
      subject_id: dto.subject_id,
      assessment_id: dto.assessment_id,
      class_section_id: dto.class_id,
      term_id: dto.term_id,
      marks_obtained: dto.marks_obtained,
      max_marks: maxMarks,
      ...(maxMarksExact ? { max_marks_exact: maxMarksExact } : {}),
      letter_grade: letter,
      points,
      remarks: dto.remarks,
      entered_by: userId,
      entered_at: now,
    },
    update: {
      marks_obtained: dto.marks_obtained,
      max_marks: maxMarks,
      ...(maxMarksExact ? { max_marks_exact: maxMarksExact } : {}),
      letter_grade: letter,
      points,
      remarks: dto.remarks,
      updated_at: now,
      entered_by: userId,
      // BDB-3: resurrect a soft-deleted row occupying the unique slot.
      deleted_at: null,
      // A restored tombstone may carry a verifier stamp from before deletion.
      // The write changes its content, so the stamp no longer attests it
      // (same rule as GradesUpsertService.createOrRestore).
      verified_by: null,
      verified_at: null,
    },
  });
}
