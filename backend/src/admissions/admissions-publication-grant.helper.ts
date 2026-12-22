import { Prisma } from '@prisma/client';
import { Logger } from '@nestjs/common';
import { admissionsNotFound } from './admissions-school-scope.helper';
import {
  AdmissionPublication,
  PublicationActor,
  PUBLICATION_CAPABILITIES,
} from './admissions-policy-publication-input.helper';

export function publicationNotFound(): never {
  Logger.warn(
    'Publication authorization denied.',
    'AdmissionsPolicyPublication',
  );
  throw admissionsNotFound('Publication not found.');
}

/** Consume the existing principal grant-issue store, never role expansion.
 * PrincipalCapabilitiesService.issue owns issue/ceiling/no-self checks. Its
 * catalogue check still refuses these operations until separately catalogued.
 * There is no bootstrap, seed or admissions-specific grant writer here.
 */
export async function assertPublicationGrant(
  tx: Prisma.TransactionClient,
  actor: PublicationActor & { mfaVerified?: boolean },
  dto: AdmissionPublication,
): Promise<void> {
  const now = new Date();
  const grant = await tx.access_grants.findFirst({
    where: {
      id: dto.grant_id,
      tenant_id: actor.tenantId,
      organization_id: dto.organization_id,
      scope_kind: 'SCHOOL',
      principal_id: actor.userId,
      role: null,
      status: 'ACTIVE',
      operations: { has: PUBLICATION_CAPABILITIES[dto.kind] },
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
