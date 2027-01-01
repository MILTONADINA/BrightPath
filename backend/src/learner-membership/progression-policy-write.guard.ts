import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import type { Request } from 'express';
import { NamedApproverService } from '../approver-grants/named-approver.service';
import { PrismaService } from '../prisma/prisma.service';
import { policyActor } from './progression-policy-actor.helper';
import { requirePolicyAuthor } from './progression-policy-author.helper';
import { POLICY_APPROVER_FAMILY } from './progression-policy-contract';

/** Check authority before cached responses too. The writer repeats this under lock. */
@Injectable()
export class ProgressionPolicyWriteGuard implements CanActivate {
  constructor(
    private readonly prisma: PrismaService,
    private readonly approvers: NamedApproverService,
  ) {}

  async canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest<Request>();
    const actor = policyActor(request);
    await this.prisma.$transaction(async (tx) => {
      if (request.params.id !== undefined) {
        await this.approvers.requireNamedApprover(
          actor.organizationId,
          POLICY_APPROVER_FAMILY,
          actor.actorId,
          tx,
        );
      } else {
        await requirePolicyAuthor(tx, actor, this.approvers);
      }
    });
    return true;
  }
}
