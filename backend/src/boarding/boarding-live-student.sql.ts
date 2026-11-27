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

/** Closed sets of the aliases callers join `students` and the allocation table under. */
const STUDENT_ALIASES = ['s'] as const;
const ALLOCATION_ALIASES = ['a', 'x'] as const;

export function liveStudentSql(
  studentAlias: string,
  allocationAlias: string,
): Prisma.Sql {
  // Aliases are compile-time literals from this module's callers, never user
  // input; the one shared guard refuses anything else (INV-SEC-033). It is
  // called inline so the raw-SQL sink rule sees every interpolation guarded.
  return Prisma.raw(`
       AND ${assertSafeIdentifier(studentAlias, 'student alias', { allowed: STUDENT_ALIASES })}.tenant_id = ${assertSafeIdentifier(allocationAlias, 'allocation alias', { allowed: ALLOCATION_ALIASES })}.tenant_id
       AND ${assertSafeIdentifier(studentAlias, 'student alias', { allowed: STUDENT_ALIASES })}.deleted_at IS NULL
       AND (${assertSafeIdentifier(studentAlias, 'student alias', { allowed: STUDENT_ALIASES })}.current_status IS NULL
            OR ${assertSafeIdentifier(studentAlias, 'student alias', { allowed: STUDENT_ALIASES })}.current_status NOT IN ('withdrawn','graduated','transferred'))
  `);
}
