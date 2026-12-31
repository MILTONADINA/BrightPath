import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { requestGrantPrincipalId } from '../common/request-identity';
import { NamedApproverService } from '../approver-grants/named-approver.service';
import {
  AlumniOutcomesRowId,
  rowActivationBlockers,
} from './alumni-outcomes-register';
import { recordAlumniOutcomesSignal } from './alumni-outcomes-scope.helper';
import type { EvidenceFamily } from './governed-evidence/evidence-contract';

/** The path word of each family, with the register row that owns it. */
export const EVIDENCE_QUEUE_FAMILIES: Readonly<
  Record<string, { family: EvidenceFamily; row: AlumniOutcomesRowId }>
> = Object.freeze({
  'metric-values': { family: 'METRIC_VALUES', row: 'BP-BLUEPRINT-0726-001' },
  geography: { family: 'GEOGRAPHY', row: 'BP-BLUEPRINT-0728-001' },
  journeys: { family: 'JOURNEY', row: 'BP-BLUEPRINT-0729-001' },
});

type QueueRequest = Parameters<typeof requestGrantPrincipalId>[0] & {
  params: Record<string, string | undefined>;
};

/**
 * The row's register cells first (FR-016), then the stored, school-named
 * approver grant of the family at the school in the path. No role label is
 * read, and a support session is refused.
 */
@Injectable()
export class AlumniEvidenceQueueGuard implements CanActivate {
  constructor(private readonly approvers: NamedApproverService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<QueueRequest>();
    const { family: word = '', organizationId = '' } = request.params;
    const asked = Object.prototype.hasOwnProperty.call(
      EVIDENCE_QUEUE_FAMILIES,
      word,
    )
      ? EVIDENCE_QUEUE_FAMILIES[word]
      : undefined;
    if (!asked || rowActivationBlockers(asked.row).length > 0) {
      recordAlumniOutcomesSignal(
        'alumni_operation_disabled_total',
        asked?.row ?? 'UNBOUND',
      );
      throw new DomainException(
        ErrorCode.RELEASE_OPERATION_DISABLED,
        'This operation is not available in the active release.',
      );
    }
    const actor = requestGrantPrincipalId(request);
    if (
      !(await this.approvers.isNamedApprover(
        organizationId,
        asked.family,
        actor,
      ))
    ) {
      recordAlumniOutcomesSignal(
        'alumni_capability_denied_total',
        asked.family,
      );
      throw new ForbiddenException({
        code: ErrorCode.OPERATION_NOT_PERMITTED,
        message: 'Operation not permitted.',
      });
    }
    return true;
  }
}
