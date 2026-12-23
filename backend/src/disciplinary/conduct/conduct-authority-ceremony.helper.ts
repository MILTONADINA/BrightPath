import {
  ConflictException,
  ForbiddenException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { intakeRequestDigest } from './conduct-intake.helper';
import type { PrincipalActor } from '../../auth/principal-capabilities.guard';
import { assertLeafSchool } from '../../auth/role-grants/role-grant-rules.helper';
import type { ApproverFamily } from '../../approver-grants/approver-families';
import { databaseNow } from '../../approver-grants/approver-grants-clock.helper';
import {
  nominations,
  schoolMember,
} from '../../approver-grants/approver-grants-read.helper';
import type { NamedApproverService } from '../../approver-grants/named-approver.service';
import type {
  ConductAuthorityCeremonyDto,
  ConductAuthorityReceiptDto,
} from './conduct-authority.dto';

export type ConductAuthorityTx = Prisma.TransactionClient;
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
/** A uuid compares without letter case in the store, so it must here too. */
export function assertIndependent(
  actor: PrincipalActor,
  principalId: string,
): void {
  if (actor.principalId.toLowerCase() === principalId.toLowerCase())
    authorityDenied();
}

const APPROVER_FAMILY: Record<ConductCeremonyKind, ApproverFamily> = {
  'purpose.issue': 'conduct.purpose_grants',
  'purpose.renew': 'conduct.purpose_grants',
  'purpose.withdraw': 'conduct.purpose_grants',
  'safety.appoint': 'conduct.safety_appointments',
  'safety.revoke': 'conduct.safety_appointments',
  'safety.reinstate': 'conduct.safety_appointments',
  'retention.appoint': 'conduct.retention_appointments',
  'retention.revoke': 'conduct.retention_appointments',
  'retention.reinstate': 'conduct.retention_appointments',
};

/** Feature 60 FR-022: the school's live nomination of the actor for this
 * step's family is the only authority. No role, administrator or platform
 * account and no other grant admits a step; the request pins that row.
 */
export async function authorizeConductCeremony(
  approver: Pick<NamedApproverService, 'requireNamedApprover'>,
  tx: ConductAuthorityTx,
  actor: PrincipalActor,
  dto: ConductAuthorityCeremonyDto,
  kind: ConductCeremonyKind,
  now: Date,
): Promise<void> {
  if (actor.impersonated) authorityDenied();
  // An unknown school is "not found"; the approver check re-reads it under lock.
  await assertLeafSchool(tx, actor.tenantId, dto.organization_id);
  const family = APPROVER_FAMILY[kind];
  // Takes the school grant lock, so a revocation in flight is read after it.
  await approver.requireNamedApprover(
    dto.organization_id,
    family,
    actor.principalId,
    tx,
  );
  // Also fence generic versioned transitions and FK-backed withdrawal facts
  // on this exact nomination, even when their writer does not take that lock.
  await tx.$executeRaw(Prisma.sql`
    SELECT id FROM public.access_grants
      WHERE id = ${dto.authority_grant_id}::uuid
        AND tenant_id = ${actor.tenantId}::uuid
        AND organization_id = ${dto.organization_id}::uuid
      FOR UPDATE
  `);
  const at = await databaseNow(tx);
  if (!at) authorityDenied();
  const own = await nominations(tx, {
    tenantId: actor.tenantId,
    organizationId: dto.organization_id,
    family,
    personId: actor.principalId,
    at,
  });
  const pinned = dto.authority_grant_id.toLowerCase();
  const grant = own.find((row) => row.id === pinned);
  if (
    !grant ||
    grant.granted_by === actor.principalId ||
    (grant.mfa_condition === 'REQUIRED' && !actor.mfaVerified)
  )
    authorityDenied();
  if (grant.version !== dto.expected_authority_version) versionConflict();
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

/** The person who receives authority: active, and a member of that school.
 * A member of another school only is refused like an unknown person (FR-022).
 */
export async function assertConductPrincipal(
  tx: ConductAuthorityTx,
  actor: PrincipalActor,
  organizationId: string,
  principalId: string,
) {
  const principal = await tx.public_users.findFirst({
    where: { id: principalId, tenant_id: actor.tenantId, status: 'active' },
    select: { id: true },
  });
  const at = await databaseNow(tx);
  if (!at) authorityDenied();
  if (
    !principal ||
    !(await schoolMember(tx, actor.tenantId, organizationId, principalId, at))
  )
    throw new NotFoundException('Principal not found');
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
