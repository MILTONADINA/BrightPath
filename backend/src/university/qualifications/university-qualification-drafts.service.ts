import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import type { UniversityAuthorizationContext } from '../university-authorization-context.helper';
import { QualificationApproverPort } from './qualification-authority.helper';
import { qualificationScope } from './qualification-authority.helper';
import type { PolicyInput } from './qualification-contract';
import {
  draftQualificationPolicy,
  qualificationTransaction,
} from './qualification-policy.helper';

/** The first of the two people a qualification policy needs: a named approver
 * drafts, and another one publishes (UniversityQualificationsService).
 */
@Injectable()
export class UniversityQualificationDraftsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly approvers: QualificationApproverPort,
  ) {}

  async draftPolicy(
    context: UniversityAuthorizationContext,
    organizationId: string,
    input: PolicyInput,
    now = new Date(),
  ) {
    const scope = qualificationScope(context, organizationId, input);
    return qualificationTransaction(this.prisma, scope, (tx) =>
      draftQualificationPolicy(
        tx,
        this.approvers,
        scope,
        context.userId,
        input,
        now,
      ),
    );
  }
}
