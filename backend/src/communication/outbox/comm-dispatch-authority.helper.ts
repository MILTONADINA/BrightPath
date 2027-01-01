import type { Prisma } from '@prisma/client';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import {
  requireCommCapability,
  type CommCapabilityGrantSource,
  type CommCapabilityRequest,
} from './comm-capability-grants';
import { refuseDispatch } from './comm-dispatch-context.helper';

/**
 * The one dispatch authority question. A holder who lacks only the second factor
 * is asked for it; every other refusal reads the same.
 */
export async function requireDispatchAuthority(
  grants: CommCapabilityGrantSource,
  request: CommCapabilityRequest,
  within?: Prisma.TransactionClient,
): Promise<void> {
  try {
    await requireCommCapability(grants, request, within);
  } catch (error) {
    if (
      error instanceof DomainException &&
      error.code === ErrorCode.SECURITY_STEP_UP_REQUIRED
    )
      throw error;
    refuseDispatch();
  }
}
