import { ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { assertSafeIdentifier } from '../common/safe-sql-identifier.helper';
import { PrismaService } from '../prisma/prisma.service';

export type AcademicTransaction = Prisma.TransactionClient;

type AcademicParentTable =
  'academic_years' | 'terms' | 'grade_levels' | 'courses' | 'programs';

const LABELS: Record<AcademicParentTable, string> = {
  academic_years: 'Academic year',
  terms: 'Term',
  grade_levels: 'Grade level',
  courses: 'Course',
  programs: 'Program',
};

/**
 * Lock the tenant-owned parent before checking or mutating related rows.
 * PostgreSQL FK inserts take a key-share lock on this same row, so a dependent
 * create must finish before our guard query or wait until after our delete.
 */
export async function lockAcademicParent(
  tx: AcademicTransaction,
  table: AcademicParentTable,
  id: string,
  tenantId: string,
): Promise<void> {
  const rows = await tx.$queryRaw<Array<{ id: string }>>(
    Prisma.sql`
      SELECT id
      FROM ${Prisma.raw(
        `public.${assertSafeIdentifier(table, 'academic parent table', {
          allowed: Object.keys(LABELS),
        })}`,
      )}
      WHERE id = ${id}::uuid AND tenant_id = ${tenantId}::uuid
      FOR UPDATE
    `,
  );
  if (rows.length === 0)
    throw new NotFoundException(`${LABELS[table]} not found`);
}

export async function runAcademicSerialized<T>(
  prisma: PrismaService,
  operation: (tx: AcademicTransaction) => Promise<T>,
): Promise<T> {
  try {
    return await prisma.$transaction(operation, {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
    });
  } catch (error) {
    if ((error as { code?: string })?.code === 'P2034') {
      throw new ConflictException(
        'Academic configuration changed concurrently; retry the request',
      );
    }
    throw error;
  }
}
