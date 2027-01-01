import {
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import type { PrincipalActor } from '../../auth/principal-capabilities.guard';
import type {
  ConductAuthorityCeremonyDto,
  IssueConductPurposeDto,
  RenewConductPurposeDto,
} from './conduct-authority.dto';
import {
  recordConductCeremony,
  versionConflict,
  type ConductAuthorityTx,
} from './conduct-authority-ceremony.helper';
export function loadPurposeGrant(
  tx: ConductAuthorityTx,
  actor: PrincipalActor,
  dto: ConductAuthorityCeremonyDto,
  id: string,
) {
  return tx.conduct_purpose_grants
    .findFirst({
      where: {
        id,
        tenant_id: actor.tenantId,
        organization_id: dto.organization_id,
      },
    })
    .then((grant) => {
      if (!grant) throw new NotFoundException('Grant not found');
      return grant;
    });
}

export async function appendPurposeGrant(
  tx: ConductAuthorityTx,
  actor: PrincipalActor,
  dto: IssueConductPurposeDto | RenewConductPurposeDto,
  principalId: string,
  partition: string,
  renewedFrom: string | null,
  previousVersion: number,
  digest: string,
  now: Date,
  incidentId: string | null = null,
) {
  const expiresAt = new Date(dto.expires_at);
  if (!Number.isFinite(expiresAt.getTime()) || expiresAt <= now) {
    throw new UnprocessableEntityException({
      code: 'CONDUCT.GRANT.EXPIRY_REQUIRED',
    });
  }
  const grant = await tx.conduct_purpose_grants.create({
    data: {
      tenant_id: actor.tenantId,
      organization_id: dto.organization_id,
      principal_id: principalId,
      behavior_incident_id: incidentId,
      partition,
      reason_code: dto.reason_code,
      granted_by: actor.principalId,
      expires_at: expiresAt,
      created_at: now,
      version: previousVersion + 1,
      renewed_from_id: renewedFrom,
      policy_version_id: dto.policy_version_id,
      authority_grant_id: dto.authority_grant_id,
    },
    select: { id: true, version: true },
  });
  return recordConductCeremony(
    tx,
    actor,
    dto,
    renewedFrom ? 'purpose.renew' : 'purpose.issue',
    digest,
    grant.id,
    previousVersion,
    grant.version,
  );
}

/** One immutable denial fact for exactly this grant; a second is a conflict. */
export async function withdrawPurposeGrant(
  tx: ConductAuthorityTx,
  actor: PrincipalActor,
  dto: ConductAuthorityCeremonyDto,
  grant: { id: string; version: number },
  digest: string,
  now: Date,
) {
  const withdrawn = await tx.conduct_purpose_withdrawals.findFirst({
    where: {
      tenant_id: actor.tenantId,
      organization_id: dto.organization_id,
      grant_id: grant.id,
    },
    select: { id: true },
  });
  if (withdrawn) versionConflict();
  await tx.conduct_purpose_withdrawals.create({
    data: {
      tenant_id: actor.tenantId,
      organization_id: dto.organization_id,
      grant_id: grant.id,
      withdrawn_by: actor.principalId,
      created_at: now,
    },
  });
  return recordConductCeremony(
    tx,
    actor,
    dto,
    'purpose.withdraw',
    digest,
    grant.id,
    grant.version,
    grant.version,
  );
}
