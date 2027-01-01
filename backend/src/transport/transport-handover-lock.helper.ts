import { ForbiddenException, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { databaseNow } from '../approver-grants/approver-grants-clock.helper';
import { lockSchoolGrants } from '../auth/role-grants/role-grant-rules.helper';
import { holdsCapability } from '../auth/role-grants/school-capability-holding.helper';
import { beforeWrite } from '../common/errors/before-write.helper';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import type { PrismaService } from '../prisma/prisma.service';
import {
  type Db,
  TRANSPORT_SCHEMA,
  type TransportContext,
} from './transport-core.helper';
import { authorityRaced } from './transport-handover-authorities.helper';

/** FR-015.c: locate only the lock key outside the transaction. The caller
 * re-reads the record at that exact school after admission. The school lock
 * also serializes the overlap check with all other issues and revocations. */
export async function lockedAuthority<T>(
  prisma: PrismaService,
  ctx: TransportContext,
  locate: () => Promise<string>,
  work: (tx: Db, school: string, now: Date) => Promise<T>,
): Promise<T> {
  const school = await beforeWrite(() =>
    requireAppliedSchema(...TRANSPORT_SCHEMA, locate),
  );
  return requireAppliedSchema(...TRANSPORT_SCHEMA, async () => {
    try {
      return await prisma.$transaction(
        async (tx) => {
          const now = await beforeWrite(async () => {
            await lockSchoolGrants(tx, ctx.tenantId, school);
            const at = await databaseNow(tx);
            if (!at) throw authorityRaced();
            if (
              !(await holdsCapability(
                ctx.tenantId,
                school,
                'transport.handover_authority.manage',
                ctx.userId,
                at,
                tx,
              ))
            ) {
              Logger.warn('handover_authority_grant_denied', 'Transport');
              throw new ForbiddenException();
            }
            return at;
          });
          return work(tx, school, now);
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted },
      );
    } catch (error) {
      const code = (error as { code?: string })?.code;
      if (code === 'P2002' || code === 'P2034') throw authorityRaced();
      throw error;
    }
  });
}
