import { Prisma } from '@prisma/client';

/**
 * R77-03: return the student's existing OPEN (exited_at null) enrollment_history
 * placement on a class, used to short-circuit a double-clicked transfer/repeat
 * so it does not open a second concurrent placement. `repeatOnly` narrows to a
 * prior repeat row (target == source class, where the close-then-recreate would
 * otherwise ping-pong).
 */
export function openOnClass(
  tx: Prisma.TransactionClient,
  tenantId: string,
  studentId: string,
  classId: string,
  repeatOnly = false,
) {
  return tx.enrollment_history.findFirst({
    where: {
      tenant_id: tenantId,
      student_id: studentId,
      class_id: classId,
      exited_at: null,
      deleted_at: null,
      ...(repeatOnly ? { is_repeat: true } : {}),
    },
  });
}
