import type { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import { APP_ROLES, type AppRole } from '../auth/app-roles';

/** FR-003: all guardian authorization, audience and payload reads (including
 * mixed-role branches and page totals) share one PostgreSQL snapshot. */
export function materialSnapshot<T>(
  db: PrismaService,
  roles: AppRole[],
  read: (tx: Prisma.TransactionClient) => Promise<T>,
): Promise<T> {
  return roles.includes(APP_ROLES.PARENT)
    ? db.$transaction(read, { isolationLevel: 'RepeatableRead' })
    : read(db);
}
