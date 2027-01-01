import { BadRequestException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { loadSessionElevation } from '../auth/mfa-session-proof.helper';
import { requireSchoolCapability } from '../auth/role-grants/school-capability-holding.helper';
import { lockSchoolGrants } from '../auth/role-grants/role-grant-rules.helper';
import { StepUpRefusal } from '../common/errors/step-up-refusal.exception';
import { ErrorCode } from '../common/errors/error-codes';

/**
 * STRUCT-SUBJ-010: after the school grant lock, the session's second factor is
 * read again in the writing transaction. The request snapshot is not proof.
 */
export async function lockAndProveSecondFactor(
  tx: Prisma.TransactionClient,
  req: { user?: { sub?: string; sessionId?: string | null } },
  tenantId: string,
  organizationId: string,
): Promise<void> {
  await lockSchoolGrants(tx, tenantId, organizationId);
  const proof = await loadSessionElevation(
    tx,
    req.user?.sub ?? '',
    req.user?.sessionId ?? null,
  );
  if (!proof)
    throw new StepUpRefusal(
      ErrorCode.SECURITY_STEP_UP_REQUIRED,
      'A second factor is required. Nothing was written.',
    );
}

/** The draft's authority, read in the writing transaction. */
export const drafterAuthority =
  (
    req: Parameters<typeof lockAndProveSecondFactor>[1] &
      Parameters<typeof requireSchoolCapability>[0],
    tenantId: string,
    organizationId: string,
  ) =>
  async (tx: Prisma.TransactionClient) => {
    await lockAndProveSecondFactor(tx, req, tenantId, organizationId);
    await requireSchoolCapability(
      req,
      organizationId,
      'academic.subject.write',
      tx,
      true,
    );
  };

/** The publisher's second factor; the nomination is read by the service. */
export const publisherAuthority =
  (
    req: Parameters<typeof lockAndProveSecondFactor>[1],
    tenantId: string,
    organizationId: string,
  ) =>
  (tx: Prisma.TransactionClient) =>
    lockAndProveSecondFactor(tx, req, tenantId, organizationId);

/** Every write carries one request id. */
export function idempotencyKey(req: {
  headers: Record<string, unknown>;
}): string {
  const key = req.headers['idempotency-key'];
  if (typeof key !== 'string' || !key.trim() || key.length > 128) {
    throw new BadRequestException(
      'An Idempotency-Key header of 1 to 128 characters is required',
    );
  }
  return key;
}
