import { Prisma } from '@prisma/client';
import { lockLiveStudent } from '../common/lock-live-student.helper';

/**
 * Lock the live student row at the write boundary. A preflight deleted_at
 * check can go stale while the request waits on another lock; without this
 * row lock the write can succeed after withdrawal and leave a hidden occupied
 * bed, boarding allocation, or pending exeat behind.
 */
export async function lockLiveBoardingStudent(
  tx: Pick<Prisma.TransactionClient, '$queryRaw'>,
  studentId: string,
  tenantId: string,
) {
  await lockLiveStudent(tx, studentId, tenantId);
}
