import { Prisma } from '@prisma/client';
import { schoolMember } from '../approver-grants/approver-grants-read.helper';
import { databaseNow } from '../approver-grants/approver-grants-clock.helper';
import { findRecentSessionReauthProof } from '../auth/session-reauth-proof.helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import {
  publicationNotFound,
  PublicationRequest,
} from './admissions-publication-grant.helper';
import { PublicationProvenance } from './admissions-publication-provenance.helper';

/**
 * Feature 04 FR-022: asked before anything about the school's approvers, so that
 * a person outside that exact school cannot tell whether it has named anyone.
 */
export async function assertSchoolMember(
  tx: Prisma.TransactionClient,
  tenantId: string,
  organizationId: string,
  personId: string,
): Promise<void> {
  if (!(await schoolMember(tx, tenantId, organizationId, personId)))
    publicationNotFound();
}

/**
 * Feature 04 FR-022: the publish operations are declared MFA REQUIRED. The proof
 * is the server's own record for this tenant, person and session; no flag from
 * the caller stands in for it.
 */
export async function assertRecentStepUp(
  prisma: PrismaService,
  request: PublicationRequest,
): Promise<void> {
  const { tenant_id: tenantId, sub: userId, sessionId } = request.user ?? {};
  const proof =
    tenantId && userId && sessionId
      ? await findRecentSessionReauthProof(prisma, {
          tenantId,
          userId,
          sessionId,
        })
      : null;
  if (!proof)
    throw new DomainException(
      ErrorCode.AUTH_MFA_REQUIRED,
      'Sign in again to publish admission policy.',
    );
}

/**
 * Feature 04 FR-025, on the database clock: a new version replaces the one in
 * force, so it must itself be in force.
 */
export async function assertWindowCurrent(
  tx: Prisma.TransactionClient,
  window: Pick<PublicationProvenance, 'effective_from' | 'effective_to'>,
): Promise<void> {
  const now = await databaseNow(tx);
  if (!now) publicationNotFound();
  if (
    new Date(window.effective_from) > now ||
    (window.effective_to !== null && new Date(window.effective_to) <= now)
  )
    throw new DomainException(
      ErrorCode.VALIDATION_FIELD_INVALID,
      'A publication must be in force when it is made.',
    );
}
