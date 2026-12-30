import { Prisma } from '@prisma/client';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import {
  isUniqueViolation,
  recordNotFound,
  type RecordBoundaryDb,
} from '../record-boundary-common.helper';
import {
  TRANSFER_OPEN_STATES,
  transferAlreadyOpen,
} from './transfer-record.helper';
import { scalarText } from '../../common/scalar-text.helper';

/** The learner must be a live student of the source school. */
export async function assertLearnerAtSource(
  tx: RecordBoundaryDb,
  tenantId: string,
  organizationId: string,
  learnerId: string,
): Promise<void> {
  const learner = await tx.students.findFirst({
    where: {
      id: learnerId,
      tenant_id: tenantId,
      organization_id: organizationId,
      deleted_at: null,
    },
    select: { id: true },
  });
  if (!learner) throw recordNotFound();
}

/** One open transfer per learner (FR-035); the database index is the arbiter. */
export async function assertNoOpenTransfer(
  tx: RecordBoundaryDb,
  tenantId: string,
  organizationId: string,
  learnerId: string,
): Promise<void> {
  const open = await tx.internal_transfers.findFirst({
    where: {
      tenant_id: tenantId,
      organization_id: organizationId,
      learner_id: learnerId,
      state: { in: [...TRANSFER_OPEN_STATES] },
    },
    select: { id: true },
  });
  if (open) throw transferAlreadyOpen();
}

/** A lost race on the open-transfer or intent key is a typed refusal. */
export function mapTransferRequestWriteError(error: unknown): unknown {
  if (!isUniqueViolation(error)) return error;
  const meta = (error as Prisma.PrismaClientKnownRequestError).meta?.target;
  const target = Array.isArray(meta) ? meta.join(',') : scalarText(meta);
  if (target.includes('request_intent')) {
    return new DomainException(
      ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST,
      'This intent was already used for a different request. Start a new one.',
    );
  }
  return transferAlreadyOpen();
}
