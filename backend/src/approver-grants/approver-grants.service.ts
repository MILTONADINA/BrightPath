import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { PrincipalActor } from '../auth/principal-capabilities.guard';
import {
  ApproverGrantsLifecycle,
  type NominationInput,
} from './approver-grants-lifecycle.helper';
export type { NominationInput } from './approver-grants-lifecycle.helper';

/** Nest boundary for the canonical grant lifecycle specialization. */
@Injectable()
export class ApproverGrantsService {
  private readonly lifecycle: ApproverGrantsLifecycle;
  constructor(prisma: PrismaService) {
    this.lifecycle = new ApproverGrantsLifecycle(prisma);
  }

  issue(actor: PrincipalActor, input: NominationInput, at?: Date) {
    return this.lifecycle.issue(actor, input, at);
  }

  revoke(
    actor: PrincipalActor,
    input: Parameters<ApproverGrantsLifecycle['revoke']>[1],
    at?: Date,
  ) {
    return this.lifecycle.revoke(actor, input, at);
  }
}
