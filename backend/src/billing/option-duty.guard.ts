import {
  ExecutionContext,
  ForbiddenException,
  Inject,
  Injectable,
  Optional,
} from '@nestjs/common';
import { NamedApproverService } from '../approver-grants/named-approver.service';
import { scope } from './options-read.helper';
import { SUBJECT_CATALOGUE_APPROVER_FAMILY } from './subject-catalogue.ports';
import type { SchoolCapabilityRequest } from '../auth/role-grants/school-capability.guard';
import { WEB_CEREMONIES_RUNTIME } from '../auth/web-ceremonies/web-ceremonies.runtime';
import {
  requirePurposeElevation,
  type PurposeElevationRuntime,
} from '../auth/web-credentials/purpose-elevation.helper';
import { ErrorCode } from '../common/errors/error-codes';
import { StepUpRefusal } from '../common/errors/step-up-refusal.exception';

/** The two list-A grants also open reads. Only staff writes need SCHOOL_DUTY.
 * A purpose-free MFA snapshot is not a fresh school-duty proof. */
@Injectable()
export class OptionDutyGuard {
  constructor(
    @Optional()
    @Inject(WEB_CEREMONIES_RUNTIME)
    private readonly runtime: PurposeElevationRuntime | null = null,
  ) {}

  async canActivate(context: ExecutionContext) {
    try {
      await requirePurposeElevation(
        this.runtime,
        context.switchToHttp().getRequest(),
        'SCHOOL_DUTY',
      );
    } catch {
      throw new StepUpRefusal(
        ErrorCode.SECURITY_STEP_UP_REQUIRED,
        'Verify your second factor for this school duty.',
      );
    }
    return true;
  }
}

/** A replay bypasses the transaction, so require today's nomination here too. */
@Injectable()
export class OptionPublisherGuard {
  constructor(private readonly approvers: NamedApproverService) {}

  async canActivate(context: ExecutionContext) {
    const req = context.switchToHttp().getRequest<SchoolCapabilityRequest>();
    const body = req.body as { organizationId?: string } | undefined;
    const s = scope(req, body?.organizationId, true);
    const asked = [
      s.school,
      SUBJECT_CATALOGUE_APPROVER_FAMILY,
      s.actor,
    ] as const;
    if (await this.approvers.isNamedApprover(...asked)) return true;
    // J081-AC6: with nobody named, say what to do. Nothing has been written.
    if ((await this.approvers.decision(...asked)) === 'APPROVER_NOT_NAMED_YET')
      throw new ForbiddenException('INVITE_AND_NAME_APPROVER');
    return false;
  }
}
