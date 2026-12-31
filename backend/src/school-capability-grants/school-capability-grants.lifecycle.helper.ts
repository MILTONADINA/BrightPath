/**
 * Feature 30 FR-080, FR-081, FR-085: grant and withdraw one named capability.
 * Each transition is one transaction: authority re-read under the school lock,
 * then the grant or the revocation with its event and audit row.
 */
import type { Prisma } from '@prisma/client';
import {
  schoolGrant,
  type SchoolGrant,
  nominations,
} from '../approver-grants/approver-grants-read.helper';
import {
  canonicalPersonId,
  canonicalRecordId,
  canonicalSchoolId,
  canonicalTenantId,
} from '../auth/canonical-ids.helper';
import {
  requireId,
  requirePresent,
} from '../approver-grants/approver-grants-ids.helper';
import type { PrincipalActor } from '../auth/principal-capabilities.guard';
import {
  requestDigest,
  type GrantShape,
} from '../auth/principal-capabilities.helper';
import { issueGrantIn } from '../auth/principal-grant-issue.helper';
import { createPrismaGrantStore } from '../auth/principal-grant.store';
import type { PrismaService } from '../prisma/prisma.service';
import {
  assertGrantee,
  bindStepUp,
  capabilityIssuer,
  capabilityStore,
  conflict,
  factorOf,
  issuerAuthority,
  refuseGrant,
} from './school-capability-grants.authority.helper';
import {
  RETIRED_SCHOOL_CAPABILITIES,
  isSchoolCapability,
} from '../auth/role-grants/school-capability.catalogue';

export interface CapabilityGrantInput {
  organizationId: string;
  capability: string;
  personId: string;
  intentId: string;
  /** Omitted: the database time read under the school lock. */
  effectiveFrom?: Date;
  effectiveTo: Date;
  reason: string;
  /** The browser session whose step-up admitted this write. */
  sessionId: string;
}

export interface CapabilityWithdrawalInput {
  organizationId: string;
  grantId: string;
  intentId: string;
  reason: string;
  sessionId: string;
}

/** The longest a named grant runs (FR-081). */
const MAX_WINDOW_MS = 366 * 86_400_000;

const canonicalActor = (actor: PrincipalActor): PrincipalActor => ({
  ...actor,
  tenantId: requirePresent(actor.tenantId, canonicalTenantId),
  principalId: requirePresent(actor.principalId, canonicalPersonId),
});

function requireReason(reason: string): void {
  if (typeof reason !== 'string' || !reason.trim() || reason.length > 500)
    conflict('CAPABILITY_GRANT_REASON_REQUIRED');
}

function assertWindow(from: Date | undefined, to: Date): void {
  if (
    (from && !Number.isFinite(from.getTime())) ||
    !(to instanceof Date) ||
    !Number.isFinite(to.getTime()) ||
    (from && to <= from)
  )
    conflict('CAPABILITY_GRANT_WINDOW_INVALID');
}

async function audit(
  tx: Prisma.TransactionClient,
  actor: PrincipalActor,
  grant: { id: string; organization_id: string | null; operations: string[] },
  action: 'issued' | 'revoked',
  reason: string,
  stepUp: string,
): Promise<void> {
  await tx.audit_logs.create({
    data: {
      tenant_id: actor.tenantId,
      user_id: actor.principalId,
      school_id: grant.organization_id,
      action: `access.school_capability.${action}`,
      resource_type: 'access_grant',
      resource_id: grant.id,
      status: 'success',
      changes: { reason, operations: grant.operations, step_up: stepUp },
    },
  });
}

export async function grantCapability(
  prisma: PrismaService,
  caller: PrincipalActor,
  request: CapabilityGrantInput,
): Promise<SchoolGrant | { id: string }> {
  // FR-080: an unlisted value is refused before any read or write.
  if (!isSchoolCapability(request.capability))
    refuseGrant('CAPABILITY_UNKNOWN');
  requireReason(request.reason);
  assertWindow(request.effectiveFrom, request.effectiveTo);
  const actor = canonicalActor(caller);
  const input = {
    ...request,
    organizationId: requireId(request.organizationId, canonicalSchoolId),
    personId: requireId(request.personId, canonicalPersonId),
    intentId: requirePresent(request.intentId, canonicalRecordId),
  };
  const digest = requestDigest({
    action: 'capability.grant',
    actor: actor.principalId,
    tenantId: actor.tenantId,
    ...input,
    intentId: null,
    sessionId: null,
  });
  return prisma.$transaction(async (tx) => {
    const { adminGrantIds, at, appointmentEnd } = await capabilityIssuer(
      tx,
      actor,
      input.organizationId,
    );
    const stepUp = await bindStepUp(
      tx,
      actor,
      input.sessionId,
      input.organizationId,
    );
    await assertGrantee(tx, actor, input.organizationId, input.personId, at);
    const store = capabilityStore(tx, {
      tenantId: actor.tenantId,
      organizationId: input.organizationId,
      reason: input.reason,
    });
    const prior = await store.findGrantByIntent(actor.tenantId, input.intentId);
    if (prior) {
      if (prior.request_digest !== digest)
        conflict('CAPABILITY_GRANT_INTENT_CONFLICT');
      return prior;
    }
    if (input.effectiveFrom && input.effectiveFrom < at)
      conflict('CAPABILITY_GRANT_BACKDATE_REFUSED');
    const effectiveFrom = input.effectiveFrom ?? at;
    if (input.effectiveTo <= effectiveFrom)
      conflict('CAPABILITY_GRANT_WINDOW_INVALID');
    // Instants, not days: the appointment's own end is the latest admitted.
    if (
      input.effectiveTo.getTime() - effectiveFrom.getTime() > MAX_WINDOW_MS ||
      (appointmentEnd && input.effectiveTo > appointmentEnd)
    )
      conflict('CAPABILITY_GRANT_WINDOW_INVALID');
    // FR-084: one live or scheduled grant of a capability per person and school.
    const held = await nominations(tx, {
      tenantId: actor.tenantId,
      organizationId: input.organizationId,
      personId: input.personId,
      at,
      includeScheduled: true,
    });
    if (
      held.some(
        (row) =>
          row.operations.length === 1 && row.operations[0] === input.capability,
      )
    )
      conflict('CAPABILITY_GRANT_ALREADY_HELD');
    const mfa = factorOf(input.capability);
    const shape: GrantShape = {
      scope_kind: 'SCHOOL',
      organization_id: input.organizationId,
      operations: [input.capability],
      purposes: [],
      forbidden_purposes: [],
      delegable: false,
      mfa_condition: mfa,
      effective_from: effectiveFrom,
      effective_to: input.effectiveTo,
    };
    const authority = issuerAuthority(
      input.organizationId,
      input.capability,
      adminGrantIds,
      appointmentEnd,
    );
    const { grant } = await issueGrantIn(
      { delegableSet: () => Promise.resolve(authority) },
      store,
      actor,
      {
        intent_id: input.intentId,
        principal_id: input.personId,
        scope_kind: 'SCHOOL',
        organization_id: input.organizationId,
        operations: [input.capability],
        mfa_condition: mfa,
        grantor_authority_stamp: authority.authorityStamp,
      },
      shape,
      digest,
      at,
    );
    await audit(tx, actor, grant, 'issued', input.reason, stepUp);
    return grant;
  });
}

/** The capability grant of this school by id, a retired id's included, so that
 * it can be withdrawn (FR-089); anything else is not found. */
async function target(
  tx: Prisma.TransactionClient,
  tenantId: string,
  organizationId: string,
  grantId: string,
): Promise<SchoolGrant> {
  const row = await tx.access_grants.findFirst({
    where: {
      id: grantId,
      tenant_id: tenantId,
      organization_id: organizationId,
      scope_kind: 'SCHOOL',
      role: null,
    },
  });
  if (
    !row ||
    row.operations.length !== 1 ||
    !(
      isSchoolCapability(row.operations[0]) ||
      RETIRED_SCHOOL_CAPABILITIES.includes(row.operations[0])
    )
  )
    refuseGrant('CAPABILITY_GRANT_NOT_FOUND');
  return schoolGrant(row);
}

export async function withdrawCapability(
  prisma: PrismaService,
  caller: PrincipalActor,
  request: CapabilityWithdrawalInput,
): Promise<SchoolGrant> {
  requireReason(request.reason);
  const actor = canonicalActor(caller);
  const input = {
    ...request,
    organizationId: requireId(request.organizationId, canonicalSchoolId),
    grantId: requireId(request.grantId, canonicalRecordId),
    intentId: requirePresent(request.intentId, canonicalRecordId),
  };
  const digest = requestDigest({
    action: 'capability.withdraw',
    actor: actor.principalId,
    tenantId: actor.tenantId,
    ...input,
    intentId: null,
    sessionId: null,
  });
  return prisma.$transaction(async (tx) => {
    const { at } = await capabilityIssuer(tx, actor, input.organizationId);
    const stepUp = await bindStepUp(
      tx,
      actor,
      input.sessionId,
      input.organizationId,
    );
    const grant = await target(
      tx,
      actor.tenantId,
      input.organizationId,
      input.grantId,
    );
    if (grant.principal_id === actor.principalId)
      refuseGrant('CAPABILITY_GRANT_SELF');
    const scope = {
      tenant_id: actor.tenantId,
      organization_id: input.organizationId,
    };
    const replay = await tx.access_grant_revocations.findFirst({
      where: { ...scope, intent_id: input.intentId },
    });
    if (replay) {
      if (replay.request_digest !== digest || replay.grant_id !== grant.id)
        conflict('CAPABILITY_GRANT_INTENT_CONFLICT');
      return grant;
    }
    const ended = await tx.access_grant_revocations.findFirst({
      where: { ...scope, grant_id: grant.id },
    });
    if (ended || grant.status !== 'ACTIVE')
      conflict('CAPABILITY_GRANT_ALREADY_WITHDRAWN');
    await tx.access_grant_revocations.create({
      data: {
        ...scope,
        grant_id: grant.id,
        revoked_by: actor.principalId,
        revoked_at: at,
        intent_id: input.intentId,
        request_digest: digest,
        reason: input.reason,
      },
    });
    await createPrismaGrantStore(tx).appendEvent({
      ...scope,
      grant_id: grant.id,
      kind: 'REVOKED',
      from_version: grant.version,
      to_version: grant.version,
      effective_at: at,
      actor_id: actor.principalId,
      intent_id: input.intentId,
      request_digest: digest,
      reason: input.reason,
    });
    await audit(tx, actor, grant, 'revoked', input.reason, stepUp);
    return grant;
  });
}
