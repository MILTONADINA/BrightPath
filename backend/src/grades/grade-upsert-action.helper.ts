import { Prisma } from '@prisma/client';
import { CreateGradeDto } from './dto/create-grade.dto';
import type { GradeWriteAction } from './grade-audit.helper';

type GradeSlot = {
  student_id: string;
  subject_id: string;
  assessment_id: string;
  term_id: string;
};

/** Composite unique key the bulk upsert matches on (single source for write + pre-read). */
export function gradeSlotOf(dto: CreateGradeDto): GradeSlot {
  return {
    student_id: dto.student_id,
    subject_id: dto.subject_id,
    assessment_id: dto.assessment_id,
    term_id: dto.term_id,
  };
}

/**
 * The full match key of a bulk upsert: the composite unique slot AND the tenant
 * (the upsert's where carries tenant_id, INV-TENANCY-023). A same-slot row owned
 * by another tenant is not a match for this row.
 */
type GradeMatchKey = GradeSlot & { tenant_id: string };

const matchKeyOf = (dto: CreateGradeDto): GradeMatchKey => ({
  tenant_id: dto.tenant_id,
  ...gradeSlotOf(dto),
});

const keyString = (k: GradeMatchKey): string =>
  JSON.stringify([
    k.tenant_id,
    k.student_id,
    k.subject_id,
    k.assessment_id,
    k.term_id,
  ]);

/**
 * The action each bulk row performs, aligned with `dtos`: UPDATE when its match
 * key already holds a row (live or tombstone) or an earlier row of this batch
 * claimed it, otherwise CREATE. Must run inside the same serializable
 * transaction as the upserts so it describes the rows they actually touch.
 */
export async function bulkWriteActions(
  tx: Prisma.TransactionClient,
  dtos: CreateGradeDto[],
): Promise<GradeWriteAction[]> {
  const existing = await tx.grades.findMany({
    // Mirrors the upsert's match exactly: composite slot AND tenant_id
    // (INV-TENANCY-002), so the audited action describes the row the upsert
    // touched and never reads another tenant's grades.
    where: { OR: dtos.map((dto) => matchKeyOf(dto)) },
    select: {
      tenant_id: true,
      student_id: true,
      subject_id: true,
      assessment_id: true,
      term_id: true,
    },
    // At most one row per unique slot, so the result is bounded by the batch.
    take: dtos.length,
  });
  const claimed = new Set(existing.map((row) => keyString(row)));
  return dtos.map((dto) => {
    const key = keyString(matchKeyOf(dto));
    const action: GradeWriteAction = claimed.has(key) ? 'UPDATE' : 'CREATE';
    claimed.add(key);
    return action;
  });
}
