/** What every governed family shares: its version history and its writes. */
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { leafWhere } from '../alumni-outcomes-scope.helper';
import type { AlumniOutcomesContext } from '../alumni-outcomes-scope.helper';
import type { EvidenceApproverFamily } from './evidence-contract';
import { unavailable } from './evidence-guard';

/** The version in force of one subject: the highest published one. */
export function latestPublication(
  db: Prisma.TransactionClient,
  ctx: AlumniOutcomesContext,
  family: EvidenceApproverFamily,
  subjectKey: string,
) {
  return db.alumni_evidence_publications.findFirst({
    where: { ...leafWhere(ctx), family, subject_key: subjectKey },
    orderBy: { version: 'desc' },
  });
}

export async function serializableStep<T>(
  prisma: PrismaService,
  step: (tx: Prisma.TransactionClient) => Promise<T>,
): Promise<T> {
  try {
    return await prisma.$transaction(step, {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
    });
  } catch (error) {
    // No blind retry of an unknown outcome; the caller reconciles this ID.
    if (
      error &&
      typeof error === 'object' &&
      'code' in error &&
      (error.code === 'P2034' || error.code === 'P2002')
    ) {
      unavailable('ALUMNI.EVIDENCE.RETRY_SAME_RECEIPT');
    }
    throw error;
  }
}
