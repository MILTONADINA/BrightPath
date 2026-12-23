import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import type { PolicyActor } from './policy-authority.helper';
import {
  validateEvidence,
  validateScope,
  type PolicyDraftInput,
  type PolicyDecisionInput,
} from './policy-contract';
import { changePolicy, policyConflict } from './policy-change.helper';
import { assertScopeCoversOrganization } from '../../common/organization-scope.helper';
import {
  boundPublishedPolicy,
  currentPublishedPolicy,
} from './policy-read.helper';
import type { PolicyScope } from './policy-contract';

/** Append-only policy lifecycle; shared registration and routes are wired by their owner. */
@Injectable()
export class UniversityPolicyLifecycleService {
  constructor(private readonly prisma: PrismaService) {}
  draft(actor: PolicyActor, input: PolicyDraftInput) {
    return this.change(actor, 'draft', input);
  }
  publish(actor: PolicyActor, input: PolicyDecisionInput) {
    return this.change(actor, 'published', input);
  }
  withdraw(actor: PolicyActor, input: PolicyDecisionInput) {
    return this.change(actor, 'withdrawn', input);
  }
  current(actor: PolicyActor, scope: Omit<PolicyScope, 'tenant_id'>) {
    assertScopeCoversOrganization(
      actor.organizationScope,
      scope.organization_id,
    );
    return currentPublishedPolicy(
      this.prisma,
      { ...scope, tenant_id: actor.tenantId },
      new Date(),
    );
  }
  bound(
    actor: PolicyActor,
    scope: Omit<PolicyScope, 'tenant_id'>,
    publicationId: string,
  ) {
    assertScopeCoversOrganization(
      actor.organizationScope,
      scope.organization_id,
    );
    return boundPublishedPolicy(
      this.prisma,
      { ...scope, tenant_id: actor.tenantId },
      publicationId,
    );
  }
  private async change(
    actor: PolicyActor,
    kind: 'draft' | 'published' | 'withdrawn',
    input: PolicyDraftInput | PolicyDecisionInput,
  ) {
    validateScope(input);
    validateEvidence(input);
    try {
      return await this.prisma.$transaction(
        (tx) => changePolicy(tx, actor, kind, input, new Date()),
        // Writers are serialized per school by the grant lock, which the
        // authority check takes first; read committed sees every revocation.
        { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted },
      );
    } catch (error) {
      // P2028: the wait for the school lock outlived the transaction.
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        ['P2002', 'P2028', 'P2034'].includes(error.code)
      )
        policyConflict();
      throw error;
    }
  }
}
