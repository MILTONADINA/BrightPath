import { Prisma } from '@prisma/client';

/**
 * Cascade children of `dormitories` that Prisma cannot see.
 *
 * `dormitory_assignments` is declared in the baseline DDL with
 *   dormitory_assignments_dormitory_id_fkey … ON DELETE CASCADE
 * (0_baseline/migration.sql:12021) and is still live — the vendored applied DDL
 * only ever enables RLS and installs a tenant-isolation policy on it, never a
 * DROP TABLE. It has NO `model dormitory_assignments` in schema.prisma, so
 * there is no typed delegate for it and every `tx.<table>.count()` guard is
 * structurally blind to it.
 *
 * It holds student-level boarding state — student_id, room_number, bed_number,
 * academic_year_id, term_id, assigned_date, vacated_date, status — with no
 * deleted_at column, so a dormitory delete answered 200 while erasing it.
 *
 * Same pattern as library-delete-guard.ts's raw `book_loans` count: a raw,
 * tenant-scoped COUNT until the model is introspected.
 */
export async function countDormitoryAssignments(
  tx: Prisma.TransactionClient,
  dormitoryId: string,
  tenantId: string,
): Promise<number> {
  const rows = await tx.$queryRaw<Array<{ n: bigint }>>`
    SELECT COUNT(*)::bigint AS n
    FROM public.dormitory_assignments
    WHERE dormitory_id = ${dormitoryId}::uuid AND tenant_id = ${tenantId}::uuid
  `;
  return Number(rows[0]?.n ?? 0);
}
