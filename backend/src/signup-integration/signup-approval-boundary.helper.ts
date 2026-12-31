import { ForbiddenException, Inject, Injectable } from '@nestjs/common';
import { NamedApproverService } from '../approver-grants/named-approver.service';

/** Only call at an actual approval-dependent step; ordinary signup never calls it. */
@Injectable()
export class SignupApprovalBoundary {
  constructor(
    @Inject(NamedApproverService)
    private readonly approvers: Pick<NamedApproverService, 'decision'>,
  ) {}
  async require(input: {
    organizationId: string;
    family: string;
    actorId: string;
    subjectId: string;
  }): Promise<void> {
    const decision = await this.approvers.decision(
      input.organizationId,
      input.family,
      input.actorId,
    );
    if (decision === 'APPROVER_NOT_NAMED_YET') {
      throw new ForbiddenException({
        code: 'SCHOOL_APPROVER_REQUIRED',
        message: 'Invite and name another person as approver for this step.',
      });
    }
    if (input.actorId === input.subjectId)
      throw new ForbiddenException({ code: 'SCHOOL_SELF_APPROVAL_REFUSED' });
    if (decision !== 'NAMED_APPROVER')
      throw new ForbiddenException({ code: 'SCHOOL_APPROVER_NOT_GRANTED' });
  }
}
