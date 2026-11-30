import { Logger } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { rolesHolding } from '../auth/role-grants/first-school-role.catalogue';
import {
  livePlatformRoleGrants,
  type RoleGrantClient,
} from '../auth/role-grants/role-grant.resolver';

/** The list A row this operation is (FIRST_SCHOOL_PORTAL_V1 row 1). */
export const PROVISION_OPERATION_ID = 'BP-TENANT-PROVISION-001';

const logger = new Logger('TenantProvisioningAuthority');

/**
 * BP-TENANT-PROVISION-001 authority, read from the backend catalogue and the
 * grant store, never from a role label: the closed OWNER-GRANT-001 catalogue
 * names the roles holding the row, and of those only platform_operator can be
 * held here, through a live PLATFORM grant of a live operator profile. A
 * school administrator of any tenant holds no PLATFORM grant and is refused
 * before any read of provisioning state or any write. The denial is logged
 * by code only (no principal, tenant or request content).
 */
export async function assertProvisioningOperator(
  client: RoleGrantClient,
  operatorId: string,
  now: Date,
): Promise<void> {
  if (rolesHolding(PROVISION_OPERATION_ID).includes('platform_operator')) {
    const live = await livePlatformRoleGrants(client, {
      principalId: operatorId,
      now,
    });
    if (live.length > 0) return;
  }
  logger.warn(`tenant.provision denied: ${ErrorCode.ACCESS_AUTHORITY_DENIED}`);
  throw new DomainException(ErrorCode.ACCESS_AUTHORITY_DENIED, 'Not permitted');
}
