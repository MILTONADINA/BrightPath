import { ConflictException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { ErrorCode } from '../../common/errors/error-codes';
import { assertGrantKeepsDutiesApart } from '../duty-conflicts/duty-grant-check.helper';
import { readHeldGrants } from '../duty-conflicts/duty-held-grants.helper';
import {
  canonicalActor,
  canonicalPersonId,
  canonicalSchoolId,
  canonicalTenantId,
} from '../canonical-ids.helper';
import { lockPersonDuties } from '../person-duty-lock.helper';
import { assertNoHeldDutyConflict } from '../principal-grant-issue.helper';
import {
  createPrismaGrantStore,
  readDutyConflicts,
} from '../principal-grant.store';
import {
  isSchoolRole,
  ROLE_CAPABILITIES,
  type SchoolRole,
} from './first-school-role.catalogue';
import type { RoleGrantRow } from './role-grant.resolver';
import {
  assertGranteeInTenant,
  assertLeafSchool,
  assertNoDuplicateOrDutyConflict,
  grantorAuthorized,
  isUniqueViolation,
  lockSchoolGrants,
  refuse,
  roleGrantDigest,
  type RoleGrantActor,
  type RoleGrantTx,
  sha256,
  toRoleGrantView,
} from './role-grant-rules.helper';
import type {
  RoleGrantIssueDto,
  RoleGrantViewDto,
} from './dto/role-grants.dto';

/**
 * BP-GRANT-ISSUE-001 (OWNER-GRANT-001): issue exactly one effective-dated role
 * grant at one ADR-006 leaf school, or refuse before any row exists.
 * Rules (all server-side): no self-grant; the platform operator role is never
 * issued here; only the platform operator grants a school administrator;
 * only a school administrator of this school grants teacher and finance
 * roles; preparer and approver never together; no duplicate. The grant, its
 * ISSUED event and its audit fact commit in one transaction, and the intent id
 * makes a retry return the first outcome (durable idempotency).
 */
export type RoleGrantRoot = RoleGrantTx & {
  $transaction<T>(fn: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T>;
};

/** Clock skew tolerated before an explicit start counts as backdated. */
const BACKDATE_TOLERANCE_MS = 60_000;

const GRANT_SELECT = {
  id: true,
  tenant_id: true,
  organization_id: true,
  principal_id: true,
  role: true,
  granted_by: true,
  effective_from: true,
  effective_to: true,
  request_digest: true,
} as const;

export interface RoleGrantWrite {
  tenantId: string;
  organizationId: string;
  principalId: string;
  role: SchoolRole;
  grantedBy: string;
  effectiveFrom: Date;
  effectiveTo: Date | null;
  intentId: string;
  digest: string;
  now: Date;
  auditAction: string;
}

/**
 * The single write path into the grant store for a role grant (used by the
 * issue endpoint and by invitation acceptance). Runs inside the caller's
 * transaction: lock, duplicate and duty checks, then grant + event + audit.
 */
export async function writeRoleGrant(
  tx: RoleGrantTx,
  given: RoleGrantWrite,
): Promise<RoleGrantRow> {
  // One spelling before any comparison, lock key or query (feature-30 FR-034).
  const w: RoleGrantWrite = {
    ...given,
    tenantId: canonicalTenantId(given.tenantId),
    organizationId: canonicalSchoolId(given.organizationId),
    principalId: canonicalPersonId(given.principalId),
    grantedBy: canonicalPersonId(given.grantedBy),
  };
  if (w.principalId === w.grantedBy) {
    refuse(
      ErrorCode.ACCESS_GRANT_SELF_ESCALATION,
      'You cannot grant access to yourself',
    );
  }
  await lockSchoolGrants(tx, w.tenantId, w.organizationId);
  // School first, then person: the order of every grant writer (FR-037).
  await lockPersonDuties(tx, w.tenantId, w.principalId);
  await assertNoDuplicateOrDutyConflict(tx, {
    tenantId: w.tenantId,
    organizationId: w.organizationId,
    principalId: w.principalId,
    role: w.role,
    now: w.now,
  });
  // The role's operations beside every duty held or scheduled, under the same
  // lock and rules as the other grant writers (feature-30 FR-038).
  await assertNoHeldDutyConflict(createPrismaGrantStore(tx), {
    tenantId: w.tenantId,
    principalId: w.principalId,
    organizationId: w.organizationId,
    operations: ROLE_CAPABILITIES[w.role],
    at: w.now,
  });
  // Feature 82 FR-019: the published duty rules, over everything the person
  // holds where the role applies, not the role pairs alone.
  await assertGrantKeepsDutiesApart(
    {
      findHeldGrants: (query) => readHeldGrants(tx, query),
      dutyConflicts: (tenantId, organizationId) =>
        readDutyConflicts(tx, tenantId, organizationId),
    },
    {
      tenantId: w.tenantId,
      principalId: w.principalId,
      organizationId: w.organizationId,
      operations: ROLE_CAPABILITIES[w.role],
      at: w.now,
    },
  );
  const grant = (await tx.access_grants.create({
    data: {
      tenant_id: w.tenantId,
      scope_kind: 'SCHOOL',
      organization_id: w.organizationId,
      principal_id: w.principalId,
      role: w.role,
      operations: [...ROLE_CAPABILITIES[w.role]],
      purposes: [],
      forbidden_purposes: [],
      delegable: false,
      mfa_condition: 'NONE',
      effective_from: w.effectiveFrom,
      effective_to: w.effectiveTo,
      status: 'ACTIVE',
      version: 1,
      parent_grant_id: null,
      granted_by: w.grantedBy,
      intent_id: w.intentId,
      request_digest: w.digest,
      grant_key: sha256(
        JSON.stringify([
          'role',
          w.principalId,
          w.organizationId,
          w.role,
          w.intentId,
        ]),
      ),
    },
    select: GRANT_SELECT,
  })) as RoleGrantRow;
  await tx.access_grant_events.create({
    data: {
      tenant_id: w.tenantId,
      organization_id: w.organizationId,
      grant_id: grant.id,
      kind: 'ISSUED',
      from_version: null,
      to_version: 1,
      effective_at: w.effectiveFrom,
      actor_id: w.grantedBy,
      intent_id: w.intentId,
      request_digest: w.digest,
      reason: null,
    },
  });
  await tx.audit_logs.create({
    data: {
      tenant_id: w.tenantId,
      user_id: w.grantedBy,
      action: w.auditAction,
      resource_type: 'access_grant',
      resource_id: grant.id,
      school_id: w.organizationId,
      status: 'success',
      changes: {
        role: w.role,
        principal_id: w.principalId,
        effective_from: w.effectiveFrom.toISOString(),
        effective_to: w.effectiveTo ? w.effectiveTo.toISOString() : null,
      },
    },
  });
  return grant;
}

function window(dto: RoleGrantIssueDto, now: Date) {
  const from = dto.effective_from ? new Date(dto.effective_from) : now;
  const to = dto.effective_to ? new Date(dto.effective_to) : null;
  if (from.getTime() < now.getTime() - BACKDATE_TOLERANCE_MS) {
    refuse(
      ErrorCode.VALIDATION_FIELD_INVALID,
      'effective_from must not be in the past',
    );
  }
  if (to && to.getTime() <= from.getTime()) {
    refuse(
      ErrorCode.VALIDATION_FIELD_INVALID,
      'effective_to must be after effective_from',
    );
  }
  return { from, to };
}

async function replay(
  client: RoleGrantTx,
  tenantId: string,
  intentId: string,
  digest: string,
): Promise<RoleGrantViewDto | null> {
  const prior = await client.access_grants.findFirst({
    where: { tenant_id: tenantId, intent_id: intentId },
    select: GRANT_SELECT,
  });
  if (!prior) return null;
  if (prior.request_digest !== digest) {
    throw new ConflictException({
      code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
      message: 'This intent is already bound to different request content.',
    });
  }
  const revoked = await client.access_grant_revocations.findFirst({
    where: { tenant_id: tenantId, grant_id: prior.id },
    select: { revoked_at: true },
  });
  return toRoleGrantView(prior, revoked?.revoked_at ?? null, true);
}

export async function issueRoleGrant(
  prisma: RoleGrantRoot,
  caller: RoleGrantActor,
  body: RoleGrantIssueDto,
  now: Date = new Date(),
): Promise<RoleGrantViewDto> {
  // One spelling before any comparison, digest or query (feature-30 FR-034).
  const actor = canonicalActor(caller);
  const dto: RoleGrantIssueDto = {
    ...body,
    organization_id: canonicalSchoolId(body.organization_id),
    principal_id: canonicalPersonId(body.principal_id),
    tenant_id: body.tenant_id && canonicalTenantId(body.tenant_id),
  };
  if (actor.impersonated) {
    refuse(ErrorCode.ACCESS_GRANT_SELF_ESCALATION, 'Not while impersonating');
  }
  if (dto.principal_id === actor.principalId) {
    refuse(
      ErrorCode.ACCESS_GRANT_SELF_ESCALATION,
      'You cannot grant access to yourself',
    );
  }
  if (!isSchoolRole(dto.role)) {
    refuse(
      ErrorCode.ACCESS_GRANT_CEILING_EXCEEDED,
      'This role is not issued here',
    );
  }
  // No self-grant is enforced once, in writeRoleGrant (shared with invitation
  // acceptance), before any row; the table CHECK principal_id <> granted_by
  // backs it up.
  const role = dto.role;
  const tenantId = dto.tenant_id ?? actor.tenantId;
  const grantor = await grantorAuthorized(prisma, {
    actorId: actor.principalId,
    role,
    tenantId,
    organizationId: dto.organization_id,
    sessionTenantId: actor.tenantId,
    now,
  });
  if (!grantor) {
    refuse(
      ErrorCode.ACCESS_GRANT_CEILING_EXCEEDED,
      'Requested access exceeds your delegation authority',
    );
  }
  await assertLeafSchool(prisma, tenantId, dto.organization_id);
  await assertGranteeInTenant(prisma, tenantId, dto.principal_id);
  const { from, to } = window(dto, now);
  const digest = roleGrantDigest('role_grant.issue', {
    tenant_id: tenantId,
    organization_id: dto.organization_id,
    principal_id: dto.principal_id,
    role,
    effective_from: dto.effective_from,
    effective_to: dto.effective_to,
    granted_by: actor.principalId,
  });
  try {
    return await prisma.$transaction(async (raw) => {
      const tx = raw as unknown as RoleGrantTx;
      const prior = await replay(tx, tenantId, dto.intent_id, digest);
      if (prior) return prior;
      const grant = await writeRoleGrant(tx, {
        tenantId,
        organizationId: dto.organization_id,
        principalId: dto.principal_id,
        role,
        grantedBy: actor.principalId,
        effectiveFrom: from,
        effectiveTo: to,
        intentId: dto.intent_id,
        digest,
        now,
        auditAction: 'access.role_grant.issued',
      });
      return toRoleGrantView(grant, null, false);
    });
  } catch (error) {
    if (!isUniqueViolation(error)) throw error;
    // A concurrent writer with the same intent won: replay or typed conflict.
    const winner = await replay(prisma, tenantId, dto.intent_id, digest);
    if (winner) return winner;
    return refuse(
      ErrorCode.ACCESS_GRANT_DUPLICATE,
      'An identical grant already exists',
    );
  }
}
