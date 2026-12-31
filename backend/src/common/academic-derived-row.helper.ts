/**
 * BM-085: a terms, subjects or grade_levels row written from a published record
 * names its source. The label routes change typed rows only; a sourced row
 * changes by publishing a new version of its record.
 */
import type { Prisma } from '@prisma/client';
import { DomainException } from './errors/domain.exception';
import { ErrorCode } from './errors/error-codes';

const REFUSAL =
  'This was written by a published record. Publish a new version to change it.';

/**
 * The database's write guard (`academic.derived_row_guard`) under every writer
 * of these three tables. Prisma carries the raised name in the message.
 */
export function isDerivedRowGuardRefusal(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const message = (error as { message?: unknown }).message;
  return (
    typeof message === 'string' &&
    message.includes('academic.derived_row_guard')
  );
}

export function derivedRowRefusal(): DomainException {
  return new DomainException(ErrorCode.ACADEMIC_ROW_DERIVED, REFUSAL);
}

/**
 * Runs one derivation's writes with the database guard open, inside the
 * caller's transaction. Only the derivation writers call it. There is no
 * `finally`: a failed statement aborts the transaction, which drops the
 * setting, and a further statement there would hide the failure.
 */
export async function asDerivedRowWriter(
  tx: Pick<Prisma.TransactionClient, '$executeRaw'>,
  write: () => Promise<void>,
): Promise<void> {
  await tx.$executeRaw`SELECT set_config('brightpath.derived_row_writer', 'on', true)`;
  await write();
  await tx.$executeRaw`SELECT set_config('brightpath.derived_row_writer', 'off', true)`;
}

/** The subject writers name a row by id; a derived one is refused. */
export async function refuseDerivedSubject(
  db: Pick<Prisma.TransactionClient, 'subjects'>,
  id: string,
  tenantId: string,
): Promise<void> {
  const held = await db.subjects.findFirst({
    where: { id, tenant_id: tenantId },
    select: { source_subject_key: true },
  });
  refuseDerivedRow(held?.source_subject_key);
}

export function refuseDerivedRow(source: string | null | undefined): void {
  if (!source) return;
  throw derivedRowRefusal();
}
