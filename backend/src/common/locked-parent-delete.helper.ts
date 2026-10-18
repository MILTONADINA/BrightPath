import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { assertSafeIdentifier } from './safe-sql-identifier.helper';

/**
 * The closed set of parent tables this helper may lock: exactly the tables its
 * callers pass today. A new caller adds its table here in the same change, so a
 * caller-supplied name such as `profiles` is refused even though it is a
 * well-formed identifier.
 */
export const LOCKED_PARENT_TABLES = [
  'academic_departments',
  'alumni',
  'asset_categories',
  'competency_units',
  'departments',
  'extra_curricular_activities',
  'faculties',
  'industry_partners',
  'lab_equipment',
  'lms_assignments',
  'route_stops',
  'student_clubs',
  'student_course_enrollments',
  'subjects',
  'trade_departments',
  'transport_drivers',
  'transport_routes',
  'transport_vehicles',
] as const;

const LOCKED_PARENT_OPTIONS = { allowed: LOCKED_PARENT_TABLES } as const;

/**
 * Delete a tenant-owned parent row while HOLDING it locked across the
 * dependency check, so a child committed in between cannot be cascade-erased.
 *
 * The unlocked shape this replaces appeared independently in assessments,
 * terms, lab equipment and transport, and it is always wrong the same way:
 *
 *   const n = await prisma.child.count({ where: { parent_id } });   // (1)
 *   if (n > 0) throw ...                                            // (2)
 *   await prisma.parent.deleteMany({ where: { id, tenant_id } });   // (3)
 *
 * A child inserted between (1) and (3) is not counted, and ON DELETE CASCADE
 * then removes it. Both requests report success and the newly saved grade,
 * invoice, or maintenance record is gone with no error anywhere. PostgreSQL's
 * FK insert takes a key-share lock on the parent, so taking FOR UPDATE here
 * forces the inserting transaction to either finish before the guard reads or
 * wait until after the delete — which is the only thing that closes the window.
 *
 * `table` is interpolated as an identifier. It must be a member of
 * LOCKED_PARENT_TABLES (exact match), and `assertSafeIdentifier` refuses anything
 * else BEFORE any query is issued, so a future caller cannot inject SQL here.
 */
export async function deleteParentWithLockedGuard<T>(
  prisma: PrismaService,
  table: string,
  id: string,
  tenantId: string,
  notFound: () => Error,
  guardThenDelete: (tx: Prisma.TransactionClient) => Promise<T>,
  /**
   * Interactive-transaction budget in ms. Prisma's default is 5s, which is
   * ample for count-then-delete but NOT for a guard that also has to talk to
   * object storage before the row may go (assignments purge their attachments
   * inside this lock so a storage failure rolls the delete back). Callers that
   * do external I/O pass a larger, explicit budget rather than silently
   * relying on the default and timing out mid-delete.
   */
  timeoutMs?: number,
): Promise<T> {
  // Fail before a transaction is even opened.
  assertSafeIdentifier(table, 'locked parent table', LOCKED_PARENT_OPTIONS);
  return prisma.$transaction(
    async (tx) => {
      const locked = await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
      SELECT id FROM ${Prisma.raw(
        `public.${assertSafeIdentifier(table, 'locked parent table', LOCKED_PARENT_OPTIONS)}`,
      )}
      WHERE id = ${id}::uuid AND tenant_id = ${tenantId}::uuid
      FOR UPDATE
    `);
      // A row that vanished (or belongs to another tenant) must 404 rather than
      // report a successful no-op delete.
      if (locked.length === 0) throw notFound();
      return guardThenDelete(tx);
    },
    timeoutMs ? { timeout: timeoutMs } : undefined,
  );
}
