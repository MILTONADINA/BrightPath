import type { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { RecruitmentCapability } from '../common/capabilities/recruitment.capabilities';
import type { PrismaService } from '../prisma/prisma.service';
import { assertRecruitmentGrantNow } from './recruitment-live-grant.helper';
import { refusalsWriteNothing } from './recruitment-no-effect.helper';
import type { RequisitionActor } from './recruitment-requisition-model.helper';

export interface RowIntent<R extends { organization_id: string }> {
  actor: RequisitionActor;
  capability: RecruitmentCapability;
  /** The row an earlier use of this intent id wrote. */
  prior: (tx: Prisma.TransactionClient) => Promise<R | null>;
  /** The same person, record and content. */
  same: (row: R) => boolean;
  /** Shown when the intent id was used for something else. */
  conflict: string;
  /** Call `authorize` with the record's school, then read the record again. */
  write: (
    tx: Prisma.TransactionClient,
    authorize: (organizationId: string) => Promise<void>,
  ) => Promise<R>;
  /** A unique violation that no row under this intent explains. */
  raceLost: (error: unknown) => unknown;
}

/**
 * For writes that keep their intent on the row itself: one transaction reads
 * the live grant under the school lock before it writes or answers a replay.
 */
export async function runRowIntent<R extends { organization_id: string }>(
  prisma: PrismaService,
  intent: RowIntent<R>,
): Promise<R> {
  const authorizer =
    (tx: Prisma.TransactionClient) => (organizationId: string) =>
      assertRecruitmentGrantNow(
        tx,
        intent.actor,
        organizationId,
        intent.capability,
      );
  const stored = async (tx: Prisma.TransactionClient) => {
    const row = await intent.prior(tx);
    if (!row) return null;
    if (!intent.same(row)) {
      throw new DomainException(
        ErrorCode.RECRUITMENT_INTENT_CONFLICT,
        intent.conflict,
      );
    }
    await authorizer(tx)(row.organization_id);
    return row;
  };
  try {
    return await prisma.$transaction((tx) =>
      refusalsWriteNothing(
        async () => (await stored(tx)) ?? intent.write(tx, authorizer(tx)),
      ),
    );
  } catch (error) {
    if ((error as { code?: string }).code !== 'P2002') throw error;
    const winner = await prisma.$transaction((tx) =>
      refusalsWriteNothing(() => stored(tx)),
    );
    if (!winner) throw intent.raceLost(error);
    return winner;
  }
}
