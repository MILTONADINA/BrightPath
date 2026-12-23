import { ConflictException, ForbiddenException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { PrincipalActor } from '../auth/principal-capabilities.guard';
import {
  requestDigest,
  type GrantShape,
} from '../auth/principal-capabilities.helper';
import { issueGrantIn } from '../auth/principal-grant-issue.helper';
import {
  createPrismaGrantStore,
  type GrantRecord,
} from '../auth/principal-grant.store';
import { approverOperation } from './approver-families';
import { nominations, type SchoolGrant } from './approver-grants-read.helper';
import {
  assertNominee,
  nominationAuthority,
  nominationStore,
  nominationTarget,
  requireReason,
} from './approver-grants-store.helper';

export interface NominationInput {
  organizationId: string;
  family: string;
  personId: string;
  intentId: string;
  effectiveFrom: Date;
  effectiveTo: Date;
  reason: string;
  supersedesGrantId?: string;
}

/** Internal application service; no HTTP route or release operation is enabled.
 * All transitions share the existing school grant lock and recheck authority
 * AFTER acquiring it. Grants, revocations, events and audit commit together.
 */
export class ApproverGrantsLifecycle {
  constructor(private readonly prisma: PrismaService) {}

  async issue(actor: PrincipalActor, typed: NominationInput, at = new Date()) {
    // A uuid matches in any case: every self and duplicate check, the digest and
    // the stored grant use the lower-case form.
    const input = { ...typed, personId: typed.personId.toLowerCase() };
    const operation = approverOperation(input.family);
    requireReason(input.reason);
    if (
      !Number.isFinite(input.effectiveFrom.getTime()) ||
      !Number.isFinite(input.effectiveTo.getTime()) ||
      input.effectiveTo <= input.effectiveFrom
    )
      throw new ConflictException({ code: 'APPROVER_WINDOW_INVALID' });
    const digest = requestDigest({
      action: 'nominate',
      actor: actor.principalId,
      tenantId: actor.tenantId,
      ...input,
      intentId: null,
    });
    return this.prisma.$transaction(async (tx) => {
      const authority = await nominationAuthority(
        tx,
        actor,
        input.organizationId,
        input.family,
        at,
      );
      await assertNominee(tx, actor, input.organizationId, input.personId);
      const store = nominationStore(tx, {
        ...input,
        tenantId: actor.tenantId,
        parentGrantId: input.supersedesGrantId,
      });
      const prior = await store.findGrantByIntent(
        actor.tenantId,
        input.intentId,
      );
      if (prior) {
        if (prior.request_digest !== digest)
          throw new ConflictException({ code: 'APPROVER_INTENT_CONFLICT' });
        return prior;
      }
      if (input.effectiveFrom < at)
        throw new ConflictException({ code: 'APPROVER_BACKDATE_REFUSED' });
      if (input.supersedesGrantId) {
        const parent = await nominationTarget(
          tx,
          actor.tenantId,
          input.organizationId,
          input.family,
          input.supersedesGrantId,
        );
        if (parent.principal_id !== input.personId)
          throw new ConflictException({
            code: 'APPROVER_CORRECTION_SUBJECT_MISMATCH',
          });
        await this.withdraw(
          tx,
          actor,
          parent,
          randomUUID(),
          input.reason,
          digest,
          at,
        );
      }
      const existing = await nominations(tx, {
        ...input,
        tenantId: actor.tenantId,
        at,
        includeScheduled: true,
      });
      if (existing.some((row) => row.principal_id === input.personId)) {
        throw new ConflictException({ code: 'APPROVER_ALREADY_NAMED' });
      }
      const shape: GrantShape = {
        scope_kind: 'SCHOOL',
        organization_id: input.organizationId,
        operations: [operation],
        purposes: [],
        forbidden_purposes: [],
        delegable: false,
        mfa_condition: 'NONE',
        effective_from: input.effectiveFrom,
        effective_to: input.effectiveTo,
      };
      const { grant } = await issueGrantIn(
        { delegableSet: () => Promise.resolve(authority) },
        store,
        actor,
        {
          intent_id: input.intentId,
          principal_id: input.personId,
          scope_kind: 'SCHOOL',
          organization_id: input.organizationId,
          operations: [operation],
          mfa_condition: 'NONE',
          grantor_authority_stamp: authority.authorityStamp,
        },
        shape,
        digest,
        at,
      );
      await this.audit(
        tx,
        actor,
        grant,
        'access.named_approver.issued',
        input.reason,
      );
      return grant;
    });
  }

  async revoke(
    actor: PrincipalActor,
    input: {
      organizationId: string;
      family: string;
      grantId: string;
      intentId: string;
      reason: string;
    },
    at = new Date(),
  ) {
    approverOperation(input.family);
    requireReason(input.reason);
    const digest = requestDigest({
      action: 'revoke',
      actor: actor.principalId,
      tenantId: actor.tenantId,
      ...input,
      intentId: null,
    });
    return this.prisma.$transaction(async (tx) => {
      await nominationAuthority(
        tx,
        actor,
        input.organizationId,
        input.family,
        at,
      );
      const grant = await nominationTarget(
        tx,
        actor.tenantId,
        input.organizationId,
        input.family,
        input.grantId,
      );
      if (grant.principal_id === actor.principalId)
        throw new ForbiddenException({ code: 'APPROVER_SELF_NAMING' });
      const prior = await tx.access_grant_revocations.findFirst({
        where: {
          tenant_id: actor.tenantId,
          organization_id: input.organizationId,
          intent_id: input.intentId,
        },
      });
      if (prior) {
        if (prior.request_digest !== digest || prior.grant_id !== grant.id)
          throw new ConflictException({ code: 'APPROVER_INTENT_CONFLICT' });
        return grant;
      }
      await this.withdraw(
        tx,
        actor,
        grant,
        input.intentId,
        input.reason,
        digest,
        at,
      );
      return grant;
    });
  }

  private async withdraw(
    tx: Prisma.TransactionClient,
    actor: PrincipalActor,
    grant: SchoolGrant,
    intentId: string,
    reason: string,
    digest: string,
    at: Date,
  ) {
    const prior = await tx.access_grant_revocations.findFirst({
      where: {
        tenant_id: actor.tenantId,
        organization_id: grant.organization_id,
        grant_id: grant.id,
      },
    });
    if (prior)
      throw new ConflictException({ code: 'APPROVER_ALREADY_REVOKED' });
    await tx.access_grant_revocations.create({
      data: {
        tenant_id: actor.tenantId,
        organization_id: grant.organization_id,
        grant_id: grant.id,
        revoked_by: actor.principalId,
        revoked_at: at,
        intent_id: intentId,
        request_digest: digest,
        reason,
      },
    });
    await createPrismaGrantStore(tx).appendEvent({
      tenant_id: actor.tenantId,
      organization_id: grant.organization_id,
      grant_id: grant.id,
      kind: 'REVOKED',
      from_version: grant.version,
      to_version: grant.version,
      effective_at: at,
      actor_id: actor.principalId,
      intent_id: intentId,
      request_digest: digest,
      reason,
    });
    await this.audit(tx, actor, grant, 'access.named_approver.revoked', reason);
  }

  private async audit(
    tx: Prisma.TransactionClient,
    actor: PrincipalActor,
    grant: GrantRecord,
    action: string,
    reason: string,
  ) {
    await tx.audit_logs.create({
      data: {
        tenant_id: actor.tenantId,
        user_id: actor.principalId,
        school_id: grant.organization_id,
        action,
        resource_type: 'access_grant',
        resource_id: grant.id,
        status: 'success',
        changes: {
          reason,
          operations: grant.operations,
          parent_grant_id: grant.parent_grant_id,
        },
      },
    });
  }
}
