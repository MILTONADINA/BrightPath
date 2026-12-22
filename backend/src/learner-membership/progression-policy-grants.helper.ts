import { Logger } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import {
  assertLeafSchool,
  lockSchoolGrants,
  roleGrantDigest,
} from '../auth/role-grants/role-grant-rules.helper';
import {
  capabilityNotGranted,
  intentReusedWithDifferentRequest,
} from './learner-membership-errors.helper';
import {
  POLICY_APPROVE,
  POLICY_NAME_APPROVER,
  validatePolicyRecord,
  type ProgressionPolicyRecord,
  type ProgressionPolicyActor,
} from './progression-policy-contract';
import { writeLearnerMembershipAudit } from './learner-membership-audit.helper';
import { policyRecordFacts } from './progression-policy-record.helper';

type Tx = Prisma.TransactionClient;

/** Explicit operation grants only: a role, rank or administrator label never suffices. */
export async function requirePolicyGrant(
  tx: Tx,
  actor: ProgressionPolicyActor,
  capability: typeof POLICY_APPROVE | typeof POLICY_NAME_APPROVER,
  now = new Date(),
): Promise<string> {
  await lockSchoolGrants(tx, actor.tenantId, actor.organizationId);
  await assertLeafSchool(tx, actor.tenantId, actor.organizationId);
  const where = {
    tenant_id: actor.tenantId,
    organization_id: actor.organizationId,
  };
  const rows = await tx.access_grants.findMany({
    where: {
      ...where,
      principal_id: actor.actorId,
      scope_kind: 'SCHOOL',
      role: null,
      operations: { equals: [capability] },
      status: 'ACTIVE',
      effective_from: { lte: now },
      OR: [{ effective_to: null }, { effective_to: { gt: now } }],
    },
    select: {
      id: true,
      granted_by: true,
      parent_grant_id: true,
      intent_id: true,
    },
    take: 100,
  });
  // A capped read cannot establish completeness; refuse rather than pick an arbitrary grant.
  if (rows.length < 100) {
    for (const row of rows) {
      if (row.granted_by === actor.actorId) continue;
      const revoked = await tx.access_grant_revocations.findFirst({
        where: { ...where, grant_id: row.id },
        select: { id: true },
      });
      if (revoked) continue;
      if (capability === POLICY_APPROVE) {
        if (!row.parent_grant_id) continue;
        const issuer = await tx.access_grants.findFirst({
          where: {
            ...where,
            id: row.parent_grant_id,
            principal_id: row.granted_by,
            scope_kind: 'SCHOOL',
            role: null,
            operations: { equals: [POLICY_NAME_APPROVER] },
          },
          select: { id: true, granted_by: true },
        });
        const issued = await tx.access_grant_events.findFirst({
          where: {
            ...where,
            grant_id: row.id,
            actor_id: row.granted_by,
            kind: 'ISSUED',
            intent_id: row.intent_id,
          },
          select: { id: true },
        });
        if (!issuer || issuer.granted_by === row.granted_by || !issued)
          continue;
      }
      return row.id;
    }
  }
  Logger.warn('Progression policy capability denied', 'ProgressionPolicy');
  throw capabilityNotGranted();
}

/**
 * School naming path, following the grant/event/audit transaction pattern.
 * Naming authority is itself explicit, never inferred from an administrator or operator.
 * No naming-authority grant is seeded or bootstrapped by this module.
 */
export async function issuePolicyApprover(
  tx: Tx,
  actor: ProgressionPolicyActor,
  input: ProgressionPolicyRecord & {
    principal_id: string;
    intent_id: string;
    effective_from: Date;
    effective_to: Date;
  },
) {
  const record = validatePolicyRecord(input);
  const parentId = await requirePolicyGrant(tx, actor, POLICY_NAME_APPROVER);
  if (actor.actorId === input.principal_id) throw capabilityNotGranted();
  if (input.effective_to <= input.effective_from) throw capabilityNotGranted();
  const where = {
    tenant_id: actor.tenantId,
    organization_id: actor.organizationId,
  };
  const digest = roleGrantDigest(POLICY_NAME_APPROVER, {
    actor_id: actor.actorId,
    principal_id: input.principal_id,
    effective_from: input.effective_from.toISOString(),
    effective_to: input.effective_to.toISOString(),
    reason_ref: input.reason_ref,
    evidence_ref: input.evidence_ref,
    provenance_ref: input.provenance_ref,
  });
  const replay = await tx.access_grants.findFirst({
    where: { ...where, intent_id: input.intent_id },
    select: { id: true, request_digest: true },
  });
  if (replay) {
    if (replay.request_digest !== digest)
      throw intentReusedWithDifferentRequest();
    return replay.id;
  }
  const grantee = await tx.profiles.findFirst({
    where: {
      id: input.principal_id,
      tenant_id: actor.tenantId,
      organization_id: actor.organizationId,
    },
    select: { id: true },
  });
  if (!grantee) throw capabilityNotGranted();
  const grant = await tx.access_grants.create({
    data: {
      ...where,
      principal_id: input.principal_id,
      scope_kind: 'SCHOOL',
      role: null,
      operations: [POLICY_APPROVE],
      purposes: [],
      forbidden_purposes: [],
      delegable: false,
      mfa_condition: 'NONE',
      status: 'ACTIVE',
      version: 1,
      effective_from: input.effective_from,
      effective_to: input.effective_to,
      parent_grant_id: parentId,
      granted_by: actor.actorId,
      intent_id: input.intent_id,
      request_digest: digest,
      grant_key: digest,
    },
    select: { id: true },
  });
  await tx.access_grant_events.create({
    data: {
      ...where,
      grant_id: grant.id,
      kind: 'ISSUED',
      from_version: null,
      to_version: 1,
      effective_at: input.effective_from,
      actor_id: actor.actorId,
      intent_id: input.intent_id,
      request_digest: digest,
      reason: record,
    },
  });
  await writeLearnerMembershipAudit(
    tx,
    actor,
    'progression.policy.approver.issued',
    'AccessGrant',
    grant.id,
    {
      principal_id: input.principal_id,
      intent_id: input.intent_id,
      ...policyRecordFacts(
        input,
        input.effective_from.toISOString(),
        input.effective_to.toISOString(),
      ),
    },
  );
  return grant.id;
}
