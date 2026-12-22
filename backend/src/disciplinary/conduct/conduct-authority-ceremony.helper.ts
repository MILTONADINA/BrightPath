import {
  ConflictException,
  ForbiddenException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { intakeRequestDigest } from './conduct-intake.helper';
import type { PrincipalActor } from '../../auth/principal-capabilities.guard';
import {
  assertLeafSchool,
  lockSchoolGrants,
} from '../../auth/role-grants/role-grant-rules.helper';
import type {
  ConductAuthorityCeremonyDto,
  ConductAuthorityReceiptDto,
} from './conduct-authority.dto';

export type ConductAuthorityTx = Pick<
  Prisma.TransactionClient,
  | 'organizations'
  | 'public_users'
  | 'access_grants'
  | 'access_grant_revocations'
  | 'conduct_policy_versions'
  | 'conduct_purpose_grants'
  | 'conduct_purpose_withdrawals'
  | 'conduct_safety_assignments'
  | 'conduct_authority_events'
  | 'audit_logs'
  | '$executeRaw'
>;
export type ConductCeremonyKind =
  | 'purpose.issue'
  | 'purpose.renew'
  | 'purpose.withdraw'
  | 'safety.appoint'
  | 'safety.revoke'
  | 'safety.reinstate'
  | 'retention.appoint'
  | 'retention.revoke'
  | 'retention.reinstate';
const logger = new Logger('ConductAuthority');

export function authorityDenied(): never {
  logger.warn('conduct.authority.denied');
  throw new ForbiddenException({ code: 'CONDUCT.AUTHORITY.DENIED' });
}
export function versionConflict(): never {
  throw new ConflictException({ code: 'CONDUCT.AUTHORITY.VERSION_CONFLICT' });
}
export function assertIndependent(
  actor: PrincipalActor,
  principalId: string,
): void {
  if (actor.principalId === principalId) authorityDenied();
}
export function authorityPurpose(policyId: string, target: string): string {
  return `conduct:${policyId}:${target}`;
}

/** School-named operation grants, not the neighbouring role-grantor mapping.
 * Initial mandates are independently confirmed through the canonical principal
 * grant path, with this exact school-policy/target purpose. This module cannot
 * bootstrap an issuer, appoint a grantor, or infer one from an admin title.
 * New operations cannot be issued there until separately catalogued/admitted.
 */
export async function authorizeConductCeremony(
  tx: ConductAuthorityTx,
  actor: PrincipalActor,
  dto: ConductAuthorityCeremonyDto,
  kind: ConductCeremonyKind,
  target: string,
  now: Date,
): Promise<void> {
  if (actor.impersonated) authorityDenied();
  await lockSchoolGrants(tx, actor.tenantId, dto.organization_id);
  await assertLeafSchool(tx, actor.tenantId, dto.organization_id);
  // Also fence generic versioned transitions and FK-backed withdrawal facts
  // on this exact mandate, even when their writer does not take the school lock.
  await tx.$executeRaw(Prisma.sql`
    SELECT id FROM public.access_grants
      WHERE id = ${dto.authority_grant_id}::uuid
        AND tenant_id = ${actor.tenantId}::uuid
        AND organization_id = ${dto.organization_id}::uuid
      FOR UPDATE
  `);
  const purpose = authorityPurpose(dto.policy_version_id, target);
  const grant = await tx.access_grants.findFirst({
    where: {
      id: dto.authority_grant_id,
      tenant_id: actor.tenantId,
      organization_id: dto.organization_id,
      principal_id: actor.principalId,
      scope_kind: 'SCHOOL',
      role: null,
      status: 'ACTIVE',
      operations: { has: `conduct.${kind}` },
      purposes: { has: purpose },
      NOT: { forbidden_purposes: { has: purpose } },
      effective_from: { lte: now },
      OR: [{ effective_to: null }, { effective_to: { gt: now } }],
    },
    select: { id: true, version: true, granted_by: true, mfa_condition: true },
  });
  if (
    !grant ||
    grant.granted_by === actor.principalId ||
    (grant.mfa_condition !== 'NONE' &&
      !(grant.mfa_condition === 'REQUIRED' && actor.mfaVerified))
  )
    authorityDenied();
  if (grant.version !== dto.expected_authority_version) versionConflict();
  const revoked = await tx.access_grant_revocations.findFirst({
    where: {
      tenant_id: actor.tenantId,
      organization_id: dto.organization_id,
      grant_id: grant.id,
    },
    select: { id: true },
  });
  if (revoked) authorityDenied();
  const policy = await tx.conduct_policy_versions.findFirst({
    where: {
      tenant_id: actor.tenantId,
      organization_id: dto.organization_id,
      effective_from: { lte: now },
      OR: [{ effective_until: null }, { effective_until: { gt: now } }],
    },
    orderBy: [{ effective_from: 'desc' }, { id: 'desc' }],
    select: { id: true },
  });
  if (!policy || policy.id !== dto.policy_version_id) authorityDenied();
}

export async function assertConductPrincipal(
  tx: ConductAuthorityTx,
  actor: PrincipalActor,
  principalId: string,
) {
  const principal = await tx.public_users.findFirst({
    where: { id: principalId, tenant_id: actor.tenantId, status: 'active' },
    select: { id: true },
  });
  if (!principal) throw new NotFoundException('Principal not found');
}

export function ceremonyDigest(
  actor: PrincipalActor,
  kind: ConductCeremonyKind,
  resourceId: string | null,
  dto: ConductAuthorityCeremonyDto,
): string {
  const fields = Object.entries(dto).sort(([a], [b]) => a.localeCompare(b));
  return intakeRequestDigest([
    actor.tenantId,
    actor.principalId,
    kind,
    resourceId,
    fields,
  ]);
}

export async function replayConductCeremony(
  tx: ConductAuthorityTx,
  actor: PrincipalActor,
  dto: ConductAuthorityCeremonyDto,
  digest: string,
): Promise<ConductAuthorityReceiptDto | null> {
  const event = await tx.conduct_authority_events.findFirst({
    where: {
      tenant_id: actor.tenantId,
      organization_id: dto.organization_id,
      intent_id: dto.intent_id,
    },
    select: {
      purpose_grant_id: true,
      assignment_id: true,
      to_version: true,
      request_digest: true,
    },
  });
  if (!event) return null;
  if (event.request_digest !== digest)
    throw new ConflictException({ code: 'DUPLICATE_INTENT_DIFFERENT_BODY' });
  const id = event.purpose_grant_id ?? event.assignment_id;
  if (!id) throw new Error('Invalid conduct ceremony receipt');
  return { id, version: event.to_version };
}

export async function recordConductCeremony(
  tx: ConductAuthorityTx,
  actor: PrincipalActor,
  dto: ConductAuthorityCeremonyDto,
  kind: ConductCeremonyKind,
  digest: string,
  id: string,
  fromVersion: number,
  toVersion: number,
): Promise<ConductAuthorityReceiptDto> {
  const purpose = kind.startsWith('purpose.');
  const audit = await tx.audit_logs.create({
    data: {
      tenant_id: actor.tenantId,
      school_id: dto.organization_id,
      user_id: actor.principalId,
      action: `conduct.${kind}`,
      resource_type: purpose
        ? 'conduct_purpose_grant'
        : 'conduct_safety_assignment',
      resource_id: id,
      status: 'success',
      intent_id: dto.intent_id,
      outcome_version: toVersion,
    },
    select: { id: true },
  });
  await tx.conduct_authority_events.create({
    data: {
      tenant_id: actor.tenantId,
      organization_id: dto.organization_id,
      intent_id: dto.intent_id,
      request_digest: digest,
      kind,
      purpose_grant_id: purpose ? id : null,
      assignment_id: purpose ? null : id,
      from_version: fromVersion,
      to_version: toVersion,
      actor_id: actor.principalId,
      authority_grant_id: dto.authority_grant_id,
      authority_version: dto.expected_authority_version,
      policy_version_id: dto.policy_version_id,
      reason_code: dto.reason_code,
      audit_log_id: audit.id,
    },
  });
  return { id, version: toVersion };
}
