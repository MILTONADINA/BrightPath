import { Prisma } from '@prisma/client';
import { assertSafeIdentifier } from '../common/safe-sql-identifier.helper';

/**
 * "This student is still here."
 *
 * The boarding house subsystem is raw SQL over `boarding_house_allocations`,
 * which has no Prisma model and — until the shared release helper existed — no
 * writer that could end an allocation at all. Every reader guarded on
 * `s.deleted_at IS NULL`, which catches a DELETED student but not a WITHDRAWN,
 * GRADUATED or TRANSFERRED one: those go through `transitionStudentStatus`,
 * which sets `students.current_status` and does not touch `deleted_at`.
 *
 * So a whole graduating cohort kept its house places, against a fixed
 * `boarding_houses.capacity`, with no way to free them. The lifecycle path now
 * vacates the row; this predicate additionally stops rows ALREADY stale in
 * production from counting, without a data migration.
 *
 * Usage: `JOIN public.students s ON s.id = a.student_id ${liveStudentSql('s', 'a')}`
 */
export const TERMINAL_STUDENT_STATUSES = [
  'withdrawn',
  'graduated',
  'transferred',
] as const;

export function liveStudentSql(
  studentAlias: string,
  allocationAlias: string,
): Prisma.Sql {
  // Aliases are compile-time literals from this module's callers, never user
  // input; assert that so a future caller cannot smuggle SQL through them.
  for (const alias of [studentAlias, allocationAlias]) {
    if (!/^[a-z_][a-z0-9_]*$/i.test(alias)) {
      throw new Error(`unsafe SQL alias: ${alias}`);
    }
  }
  return Prisma.raw(`
       AND ${assertSafeIdentifier(studentAlias, 'student alias', { allowUppercase: true })}.tenant_id = ${assertSafeIdentifier(allocationAlias, 'allocation alias', { allowUppercase: true })}.tenant_id
       AND ${assertSafeIdentifier(studentAlias, 'student alias', { allowUppercase: true })}.deleted_at IS NULL
       AND (${assertSafeIdentifier(studentAlias, 'student alias', { allowUppercase: true })}.current_status IS NULL
            OR ${assertSafeIdentifier(studentAlias, 'student alias', { allowUppercase: true })}.current_status NOT IN ('withdrawn','graduated','transferred'))
  `);
}
