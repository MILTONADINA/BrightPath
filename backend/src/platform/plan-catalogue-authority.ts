import { Injectable } from '@nestjs/common';
import { RoleGrantTenancyLifecycleGrants } from '../auth/role-grants/role-grant-module-adapters';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

/**
 * PROVISIONAL (CTO defaults of 2026-12-31, item 3): the plan-feature and
 * operation-map routes admit as the commercial offer does, by the signed
 * operator roster naming the capability and a live platform-operator grant. No
 * product route stores saas.catalog.* on a grant, so a stored-operation check
 * admits nobody. The second-operator rule is held by the services and the
 * database functions.
 */
@Injectable()
export class PlanCatalogueAuthority {
  constructor(private readonly grants: RoleGrantTenancyLifecycleGrants) {}

  async assert(
    actorId: string,
    capability: 'saas.catalog.manage' | 'saas.catalog.approve',
    records = false,
  ): Promise<void> {
    if (await this.grants.isGranted(actorId, capability, { records })) return;
    throw new DomainException(
      ErrorCode.LIFECYCLE_OPERATION_NOT_GRANTED,
      'This price list operation is not granted',
      { capability },
    );
  }
}
