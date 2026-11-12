import { Inject, Injectable } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  ACTIVITY_CAPABILITY_GRANTS,
  ACTIVITY_OPERATION_CAPABILITY,
  type ActivityCapabilityGrantPort,
} from './activities-capability-grants.port';
import type { LeafScope } from './activities-facts.port';
import type { ActivityOperationId } from './activities-operations';

/**
 * Controller-side resolver (INV-TENANCY-002 / ADR-006): tenant from the verified
 * token; the leaf and the authority both come from the operation's capability
 * grant. No grant answers 403 before any domain read (OWNER-GRANT-001).
 */
@Injectable()
export class ActivitiesLeafScopeService {
  constructor(
    @Inject(ACTIVITY_CAPABILITY_GRANTS)
    private readonly grants: ActivityCapabilityGrantPort,
  ) {}

  async resolve(
    tenantId: string,
    actorUserId: string,
    operation: ActivityOperationId,
  ): Promise<LeafScope> {
    const organizationId = await this.grants.grantedOrganizationId(
      tenantId,
      actorUserId,
      ACTIVITY_OPERATION_CAPABILITY[operation],
    );
    if (!organizationId) {
      throw new DomainException(
        ErrorCode.ACTIVITY_CAPABILITY_NOT_GRANTED,
        'This operation is not granted to the caller.',
      );
    }
    return { tenantId, organizationId };
  }
}
