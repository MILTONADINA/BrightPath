import { BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { requireTenantId } from '../common/require-tenant-id';
import { assertSafeIdentifier } from '../common/safe-sql-identifier.helper';

/**
 * Race guard for backup restore.
 *
 * The restore used to COUNT its cascade exposure outside the transaction that
 * later deletes the parents:
 *
 *   await assertNoCascadeWipe(prisma, tenantId, targets, …);   // (1) counts 0
 *   await prisma.$transaction(tx => { tx.subjects.deleteMany(…) });  // (2)
 *
 * A `timetable_entries` row committed between (1) and (2) is never counted, and
 * `timetable_entries.subject_id … ON DELETE CASCADE` then erases it when (2)
 * runs. Both requests report success and the entry is gone with no error.
 *
 * PostgreSQL takes a FOR KEY SHARE lock on the referenced parent row when an FK
 * child is inserted, so holding FOR UPDATE on every target parent row before the
 * counts forces a concurrent insert to either finish first (and be counted) or
 * wait until the restore has committed (and then fail on the missing parent).
 *
 * Row locks only cover DIRECT children of the locked parents; the cascade also
 * reaches transitively (academic_years -> classes -> attendance_records). That
 * tail is closed by running the whole restore at SERIALIZABLE, where the guard's
 * COUNT takes a predicate lock and a concurrent insert into a counted table
 * aborts one of the two transactions instead of silently losing the row.
 *
 * Table names are interpolated as SQL identifiers, so they come from this
 * compile-time map only and NEVER from request data.
 */
const LOCKABLE_PARENTS: Record<string, string> = {
  departments: 'public.departments',
  academic_years: 'public.academic_years',
  terms: 'public.terms',
  subjects: 'public.subjects',
};

export type RestoreLockClient = {
  $queryRaw?: (query: Prisma.Sql) => Promise<unknown>;
};

/**
 * Lock every row of every target parent table for this tenant, FOR UPDATE,
 * inside the caller's transaction. Fails closed: an unknown parent table or a
 * client that cannot issue raw SQL aborts the restore rather than proceeding
 * with an unguarded delete.
 *
 * Parents are locked in a deterministic (sorted) order so two concurrent
 * restores of the same tenant queue instead of deadlocking.
 */
export async function lockRestoreParents(
  tx: RestoreLockClient,
  tenantId: string,
  parents: readonly string[],
): Promise<void> {
  requireTenantId(tenantId);
  if (parents.length === 0) return;
  if (typeof tx.$queryRaw !== 'function') {
    throw new BadRequestException(
      'Restore aborted: the parent rows could not be locked, so a concurrent ' +
        'write could be cascade-deleted without warning. No changes were made.',
    );
  }
  for (const parent of [...parents].sort()) {
    // Own-key lookup: a request key such as `constructor` must hit the
    // BadRequestException below, never the prototype chain.
    const qualified = Object.hasOwn(LOCKABLE_PARENTS, parent)
      ? LOCKABLE_PARENTS[parent]
      : undefined;
    if (!qualified) {
      throw new BadRequestException(
        `Restore aborted: "${parent}" is not a lockable restore target. ` +
          'No changes were made.',
      );
    }
    await tx.$queryRaw(Prisma.sql`
      SELECT id FROM ${Prisma.raw(
        assertSafeIdentifier(qualified, 'restore lock table', {
          qualified: true,
          allowed: Object.values(LOCKABLE_PARENTS),
        }),
      )}
      WHERE tenant_id = ${tenantId}::uuid
      FOR UPDATE
    `);
  }
}
