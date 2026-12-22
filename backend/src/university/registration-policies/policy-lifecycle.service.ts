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
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        (error.code === 'P2002' || error.code === 'P2034')
      )
        policyConflict();
      throw error;
    }
  }
}
