import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { NamedApproverService } from '../../approver-grants/named-approver.service';
import { PrismaService } from '../../prisma/prisma.service';
import {
  requirePolicyAuthority,
  type PolicyActor,
} from './policy-authority.helper';
import {
  validateEvidence,
  validateScope,
  type PolicyDraftInput,
  type PolicyDecisionInput,
  type PolicyFamily,
} from './policy-contract';
import { changePolicy, policyConflict } from './policy-change.helper';
import {
  boundPublishedPolicy,
  currentPublishedPolicy,
} from './policy-read.helper';

export interface PolicyReadScope {
  family: PolicyFamily;
  programme_key: string;
}

/** Append-only registration policy lifecycle (J152-J154, J157-J159). */
@Injectable()
export class UniversityPolicyLifecycleService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly approvers: NamedApproverService,
  ) {}
  draft(actor: PolicyActor, input: PolicyDraftInput) {
    return this.change(actor, 'draft', input);
  }
  publish(actor: PolicyActor, input: PolicyDecisionInput) {
    return this.change(actor, 'published', input);
  }
  withdraw(actor: PolicyActor, input: PolicyDecisionInput) {
    return this.change(actor, 'withdrawn', input);
  }
  current(actor: PolicyActor, scope: PolicyReadScope) {
    return this.reading(actor, scope, (tx, school) =>
      currentPublishedPolicy(tx, school, new Date()),
    );
  }
  bound(actor: PolicyActor, scope: PolicyReadScope, publicationId: string) {
    return this.reading(actor, scope, (tx, school) =>
      boundPublishedPolicy(tx, school, publicationId),
    );
  }
  private reading<T>(
    actor: PolicyActor,
    { family, programme_key }: PolicyReadScope,
    read: (
      tx: Prisma.TransactionClient,
      school: PolicyReadScope & { tenant_id: string; organization_id: string },
    ) => Promise<T>,
  ) {
    return this.prisma.$transaction(async (tx) => {
      await requirePolicyAuthority(tx, actor, family, 'read', this.approvers);
      return read(tx, {
        tenant_id: actor.tenantId,
        organization_id: actor.organizationId,
        family,
        programme_key,
      });
    });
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
        (tx) =>
          changePolicy(tx, actor, kind, input, new Date(), this.approvers),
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
