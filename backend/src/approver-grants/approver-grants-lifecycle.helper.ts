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
import type { GrantRecord } from '../auth/principal-grant.store';
import { approverOperation } from './approver-families';
import { appendNominationEnding } from './approver-grants-ending.helper';
import {
  canonicalPersonId,
  canonicalRecordId,
  canonicalSchoolId,
  canonicalTenantId,
} from '../auth/canonical-ids.helper';
import { requireId, requirePresent } from './approver-grants-ids.helper';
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
  /** Omitted: the database time read under the school lock (FR-031). */
  effectiveFrom?: Date;
  effectiveTo: Date;
  reason: string;
  supersedesGrantId?: string;
}

const canonicalActor = (actor: PrincipalActor): PrincipalActor => ({
  ...actor,
  tenantId: requirePresent(actor.tenantId, canonicalTenantId),
  principalId: requirePresent(actor.principalId, canonicalPersonId),
});

/** Internal application service; no HTTP route or release operation is enabled.
 * All transitions share the existing school grant lock and recheck authority
 * AFTER acquiring it. Grants, revocations, events and audit commit together.
 */
export class ApproverGrantsLifecycle {
  constructor(private readonly prisma: PrismaService) {}

  async issue(caller: PrincipalActor, request: NominationInput) {
    const actor = canonicalActor(caller);
    // One spelling before any comparison, digest, lock or write (FR-034).
    const input: NominationInput = {
      ...request,
      organizationId: requireId(request.organizationId, canonicalSchoolId),
      personId: requireId(request.personId, canonicalPersonId),
      intentId: requirePresent(request.intentId, canonicalRecordId),
      ...(request.supersedesGrantId === undefined
        ? {}
        : {
            supersedesGrantId: requireId(
              request.supersedesGrantId,
              canonicalRecordId,
            ),
          }),
    };
    const operation = approverOperation(input.family);
    requireReason(input.reason);
    const given = input.effectiveFrom;
    if (
      (given && !Number.isFinite(given.getTime())) ||
      !Number.isFinite(input.effectiveTo.getTime()) ||
      (given && input.effectiveTo <= given)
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
      const { authority, at } = await nominationAuthority(
        tx,
        actor,
        input.organizationId,
        input.family,
      );
      await assertNominee(tx, actor, input.organizationId, input.personId, {
        family: input.family,
        at,
      });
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
      if (given && given < at)
        throw new ConflictException({ code: 'APPROVER_BACKDATE_REFUSED' });
      const effectiveFrom = given ?? at;
      if (input.effectiveTo <= effectiveFrom)
        throw new ConflictException({ code: 'APPROVER_WINDOW_INVALID' });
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
        effective_from: effectiveFrom,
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
      await this.auditIssue(tx, actor, grant, input.reason);
      return grant;
    });
  }

  async revoke(
    caller: PrincipalActor,
    request: {
      organizationId: string;
      family: string;
      grantId: string;
      intentId: string;
      reason: string;
    },
  ) {
    const actor = canonicalActor(caller);
    const input = {
      ...request,
      organizationId: requireId(request.organizationId, canonicalSchoolId),
      grantId: requireId(request.grantId, canonicalRecordId),
      intentId: requirePresent(request.intentId, canonicalRecordId),
    };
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
      const { at } = await nominationAuthority(
        tx,
        actor,
        input.organizationId,
        input.family,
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
    await appendNominationEnding(tx, {
      tenantId: actor.tenantId,
      actorId: actor.principalId,
      grant,
      intentId,
      digest,
      reason,
      now: at,
    });
  }

  private async auditIssue(
    tx: Prisma.TransactionClient,
    actor: PrincipalActor,
    grant: GrantRecord,
    reason: string,
  ) {
    await tx.audit_logs.create({
      data: {
        tenant_id: actor.tenantId,
        user_id: actor.principalId,
        school_id: grant.organization_id,
        action: 'access.named_approver.issued',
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
