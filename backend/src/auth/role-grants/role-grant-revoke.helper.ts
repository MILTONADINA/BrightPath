import { ConflictException } from '@nestjs/common';
import { ErrorCode } from '../../common/errors/error-codes';
import { isSchoolRole } from './first-school-role.catalogue';
import { liveSchoolRoleGrants, type RoleGrantRow } from './role-grant.resolver';
import {
  grantorAuthorized,
  isUniqueViolation,
  lockSchoolGrants,
  refuse,
  roleGrantDigest,
  type RoleGrantActor,
  type RoleGrantTx,
  toRoleGrantView,
} from './role-grant-rules.helper';
import type { RoleGrantRoot } from './role-grant-issue.helper';
import type {
  RoleGrantRevokeDto,
  RoleGrantViewDto,
} from './dto/role-grants.dto';

/**
 * BP-GRANT-REVOKE-001 (OWNER-GRANT-001): revoke one role grant by appending a
 * revocation fact; the grant row, the principal and every other grant stay.
 * The revoker must be a grantor of that role at that school (the operator for
 * a school administrator, a school administrator for teacher and finance
 * roles). The last current school administrator of a school is never
 * revoked. The fact, the REVOKED event and the audit fact commit together;
 * the resolver stops honouring the grant at the next protected boundary
 * (BP-REVOCATION-001).
 */
const GRANT_SELECT = {
  id: true,
  tenant_id: true,
  organization_id: true,
  principal_id: true,
  role: true,
  granted_by: true,
  effective_from: true,
  effective_to: true,
  version: true,
} as const;

type GrantWithVersion = RoleGrantRow & { version: number };

async function replay(
  client: RoleGrantTx,
  tenantId: string,
  grant: GrantWithVersion,
  intentId: string,
  digest: string,
): Promise<RoleGrantViewDto | null> {
  const prior = await client.access_grant_revocations.findFirst({
    where: { tenant_id: tenantId, intent_id: intentId },
    select: { grant_id: true, request_digest: true, revoked_at: true },
  });
  if (!prior) return null;
  if (prior.grant_id !== grant.id || prior.request_digest !== digest) {
    throw new ConflictException({
      code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
      message: 'This intent is already bound to different request content.',
    });
  }
  return toRoleGrantView(grant, prior.revoked_at, true);
}

/** Never leave a school without a current school administrator. */
export async function assertNotLastAdministrator(
  tx: RoleGrantTx,
  grant: GrantWithVersion,
  now: Date,
): Promise<void> {
  if (grant.role !== 'school_administrator') return;
  const admins = await liveSchoolRoleGrants(tx, {
    tenantId: grant.tenant_id as string,
    organizationId: grant.organization_id as string,
    roles: ['school_administrator'],
    now,
  });
  if (!admins.some((g) => g.id !== grant.id)) {
    refuse(
      ErrorCode.ACCESS_GRANT_LAST_ADMINISTRATOR,
      'A school must keep at least one current administrator',
    );
  }
}

async function authorize(
  prisma: RoleGrantRoot,
  actor: RoleGrantActor,
  tenantId: string,
  grantId: string,
  now: Date,
): Promise<GrantWithVersion> {
  const notFound = (): never =>
    refuse(ErrorCode.ACCESS_GRANT_NOT_FOUND, 'Not found');
  const grant = (await prisma.access_grants.findFirst({
    where: {
      id: grantId,
      tenant_id: tenantId,
      scope_kind: 'SCHOOL',
      role: { not: null },
    },
    select: GRANT_SELECT,
  })) as GrantWithVersion | null;
  if (!grant || !isSchoolRole(grant.role) || !grant.organization_id)
    return notFound();
  const grantor = await grantorAuthorized(prisma, {
    actorId: actor.principalId,
    role: grant.role,
    tenantId,
    organizationId: grant.organization_id,
    sessionTenantId: actor.tenantId,
    now,
  });
  if (grantor) return grant;
  // An administrator of this school sees the grant but may not revoke this role.
  const adminHere =
    tenantId === actor.tenantId &&
    (
      await liveSchoolRoleGrants(prisma, {
        tenantId,
        organizationId: grant.organization_id,
        roles: ['school_administrator'],
        principalId: actor.principalId,
        now,
      })
    ).length > 0;
  if (adminHere) {
    refuse(
      ErrorCode.ACCESS_GRANT_CEILING_EXCEEDED,
      'This grant exceeds your own authority',
    );
  }
  return notFound();
}

export async function revokeRoleGrant(
  prisma: RoleGrantRoot,
  actor: RoleGrantActor,
  grantId: string,
  dto: RoleGrantRevokeDto,
  now: Date = new Date(),
): Promise<RoleGrantViewDto> {
  if (actor.impersonated) {
    refuse(ErrorCode.ACCESS_GRANT_SELF_ESCALATION, 'Not while impersonating');
  }
  const tenantId = dto.tenant_id ?? actor.tenantId;
  const grant = await authorize(prisma, actor, tenantId, grantId, now);
  const organizationId = grant.organization_id as string;
  const digest = roleGrantDigest('role_grant.revoke', {
    tenant_id: tenantId,
    grant_id: grant.id,
    reason: dto.reason,
    revoked_by: actor.principalId,
  });
  const run = () =>
    prisma.$transaction(async (raw) => {
      const tx = raw as unknown as RoleGrantTx;
      await lockSchoolGrants(tx, tenantId, organizationId);
      const prior = await replay(tx, tenantId, grant, dto.intent_id, digest);
      if (prior) return prior;
      const already = await tx.access_grant_revocations.findFirst({
        where: { tenant_id: tenantId, grant_id: grant.id },
        select: { id: true },
      });
      if (already) {
        refuse(
          ErrorCode.ACCESS_GRANT_VERSION_CONFLICT,
          'This grant is already revoked',
        );
      }
      await assertNotLastAdministrator(tx, grant, now);
      await tx.access_grant_revocations.create({
        data: {
          tenant_id: tenantId,
          organization_id: organizationId,
          grant_id: grant.id,
          revoked_by: actor.principalId,
          revoked_at: now,
          intent_id: dto.intent_id,
          request_digest: digest,
          reason: dto.reason ?? null,
        },
      });
      await tx.access_grant_events.create({
        data: {
          tenant_id: tenantId,
          organization_id: organizationId,
          grant_id: grant.id,
          kind: 'REVOKED',
          from_version: grant.version,
          to_version: grant.version,
          effective_at: now,
          actor_id: actor.principalId,
          intent_id: dto.intent_id,
          request_digest: digest,
          reason: dto.reason ?? null,
        },
      });
      await tx.audit_logs.create({
        data: {
          tenant_id: tenantId,
          user_id: actor.principalId,
          action: 'access.role_grant.revoked',
          resource_type: 'access_grant',
          resource_id: grant.id,
          school_id: organizationId,
          status: 'success',
          changes: { role: grant.role, principal_id: grant.principal_id },
        },
      });
      return toRoleGrantView(grant, now, false);
    });
  try {
    return await run();
  } catch (error) {
    if (!isUniqueViolation(error)) throw error;
    // A concurrent revoke won the one-fact-per-grant race: replay or conflict.
    const winner = await replay(prisma, tenantId, grant, dto.intent_id, digest);
    if (winner) return winner;
    return refuse(
      ErrorCode.ACCESS_GRANT_VERSION_CONFLICT,
      'This grant is already revoked',
    );
  }
}
