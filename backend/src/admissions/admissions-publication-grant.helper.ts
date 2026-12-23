import { Prisma } from '@prisma/client';
import { Logger } from '@nestjs/common';
import { admissionsNotFound } from './admissions-school-scope.helper';
import {
  AdmissionPublication,
  PublicationActor,
  PUBLICATION_FAMILIES,
} from './admissions-policy-publication-input.helper';
import { approverOperation } from '../approver-grants/approver-families';
import { databaseNow } from '../approver-grants/approver-grants-clock.helper';

export function publicationNotFound(): never {
  Logger.warn(
    'Publication authorization denied.',
    'AdmissionsPolicyPublication',
  );
  throw admissionsNotFound('Publication not found.');
}

/** The authenticated session user, as the JWT strategy puts it on the request. */
export interface PublicationRequest {
  user?: {
    tenant_id?: string | null;
    sub?: string;
    sessionId?: string;
    actorSub?: string;
    impersonationSessionId?: string;
  };
}

/** A command actor is only ever the authenticated person of that tenant. */
export function assertAuthenticatedActor(
  request: PublicationRequest,
  actor: PublicationActor,
): void {
  if (
    !request.user?.sub ||
    request.user.sub !== actor.userId ||
    request.user.tenant_id !== actor.tenantId
  )
    publicationNotFound();
}

/**
 * The publication names the school's own approver nomination it relies on
 * (feature 30 FR-020..FR-028): this family only, exact school and person, live
 * on the database clock, not revoked and with its independent ISSUED fact. No
 * role, capability grant, tenant-wide or platform authority is consumed. The
 * caller checks NamedApproverService first, which holds the school grant lock.
 */
export async function assertPublicationGrant(
  tx: Prisma.TransactionClient,
  actor: PublicationActor & { mfaVerified?: boolean },
  dto: AdmissionPublication,
): Promise<void> {
  const now = await databaseNow(tx);
  if (!now) publicationNotFound();
  const grant = await tx.access_grants.findFirst({
    where: {
      id: dto.grant_id,
      tenant_id: actor.tenantId,
      organization_id: dto.organization_id,
      scope_kind: 'SCHOOL',
      principal_id: actor.userId,
      role: null,
      delegable: false,
      status: 'ACTIVE',
      operations: {
        equals: [approverOperation(PUBLICATION_FAMILIES[dto.kind])],
      },
      effective_from: { lte: now },
      OR: [{ effective_to: null }, { effective_to: { gt: now } }],
    },
  });
  if (
    !grant ||
    grant.granted_by === actor.userId ||
    grant.purposes.length > 0 ||
    grant.forbidden_purposes.length > 0 ||
    (grant.mfa_condition !== 'NONE' && !actor.mfaVerified)
  ) {
    publicationNotFound();
  }
  const revoked = await tx.access_grant_revocations.findFirst({
    where: {
      tenant_id: actor.tenantId,
      organization_id: dto.organization_id,
      grant_id: grant.id,
    },
  });
  const issued = await tx.access_grant_events.findFirst({
    where: {
      tenant_id: actor.tenantId,
      organization_id: dto.organization_id,
      grant_id: grant.id,
      kind: 'ISSUED',
      actor_id: grant.granted_by,
    },
  });
  if (revoked || !issued) publicationNotFound();
}
