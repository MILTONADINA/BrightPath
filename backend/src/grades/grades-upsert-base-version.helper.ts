import { BadRequestException, ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { CreateGradeDto } from './dto/create-grade.dto';

/**
 * Upsert compare-and-set (BP-GRADE-DRAFT-001, FR-004). A write that sends
 * `base_version` (the grade updated_at the editor last read) only applies when
 * the live row still carries that version. A changed, soft-deleted or missing
 * row is stale: the write is refused with a typed 409 and nothing is written,
 * so the stored value and the editor's intended value both survive. A write
 * without `base_version` keeps the existing contract.
 */

interface BaseVersionRow {
  updated_at: Date;
  deleted_at: Date | null;
}

export function isUpsertBaseStale(
  dto: Pick<CreateGradeDto, 'base_version'>,
  row: BaseVersionRow | null,
): boolean {
  if (dto.base_version === undefined) {
    // First draft (CTO answer 1): stale only when a live grade holds the slot.
    return row !== null && !row.deleted_at;
  }
  if (!row || row.deleted_at) return true;
  return row.updated_at.getTime() !== new Date(dto.base_version).getTime();
}

export function staleBaseVersionError(
  staleRows: number,
  currentVersion?: Date | null,
): ConflictException {
  return new ConflictException({
    code: 'GRADE.STALE_BASE_VERSION',
    message:
      'A grade in this save changed after it was opened, or already exists. Nothing was saved; reload to see the current values.',
    stale_rows: staleRows,
    ...(currentVersion !== undefined
      ? {
          current_version: currentVersion ? currentVersion.toISOString() : null,
        }
      : {}),
  });
}

/** Single-row upsert: refuse when the existing row (or its absence) is stale. */
export function assertUpsertBaseCurrent(
  dto: Pick<CreateGradeDto, 'base_version'>,
  row: BaseVersionRow | null,
): void {
  if (isUpsertBaseStale(dto, row)) {
    throw staleBaseVersionError(1, row ? row.updated_at : null);
  }
}

/**
 * Bulk upsert: one bounded read of the rows the batch targets, inside the same
 * Serializable transaction as the writes. Whole-batch refusal when any row is
 * stale, matching the bulk endpoint's all-or-nothing contract.
 */
export async function assertBulkBaseVersionsCurrent(
  tx: Prisma.TransactionClient,
  dtos: CreateGradeDto[],
): Promise<void> {
  if (dtos.length === 0) return;
  const rows = await tx.grades.findMany({
    where: {
      OR: dtos.map((dto) => ({
        tenant_id: dto.tenant_id,
        student_id: dto.student_id,
        subject_id: dto.subject_id,
        assessment_id: dto.assessment_id,
        term_id: dto.term_id,
      })),
    },
    select: {
      tenant_id: true,
      student_id: true,
      subject_id: true,
      assessment_id: true,
      term_id: true,
      updated_at: true,
      deleted_at: true,
    },
    take: dtos.length,
  });
  const byKey = new Map(rows.map((row) => [rowKey(row), row] as const));
  const stale = dtos.filter((dto) =>
    isUpsertBaseStale(dto, byKey.get(rowKey(dto)) ?? null),
  ).length;
  if (stale > 0) throw staleBaseVersionError(stale);
}

/** POST /grades creates a row; a base version has no meaning there. */
export function refuseBaseVersionOnCreate(
  dto: Pick<CreateGradeDto, 'base_version'>,
): void {
  if (dto.base_version !== undefined) {
    throw new BadRequestException(
      'base_version applies to saving an existing grade, not to creating one',
    );
  }
}

function rowKey(row: {
  tenant_id: string;
  student_id: string;
  subject_id: string;
  assessment_id: string;
  term_id: string;
}): string {
  return [
    row.tenant_id,
    row.student_id,
    row.subject_id,
    row.assessment_id,
    row.term_id,
  ].join('|');
}
