import { Injectable } from '@nestjs/common';
import type { LocalePolicyCapabilityId } from '../common/capabilities/locale-policy.capabilities';

/**
 * Source of locale-policy capabilities. OWNER-GRANT-001 is OPEN: until it is
 * decided, role labels create no authority, so this service grants no
 * capability from any source and every operation that needs one is refused.
 * There is no grant table and no grant route. Tests supply their own stub.
 */
@Injectable()
export class LocalePolicyCapabilityService {
  /** The schools of the tenant in which the actor holds the capability. */
  organizationsWith(
    _tenantId: string,
    _actorId: string,
    _capability: LocalePolicyCapabilityId,
  ): Promise<string[]> {
    return Promise.resolve([]);
  }
}
