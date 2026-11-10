import { Injectable } from '@nestjs/common';
import type { LmsOfflineCapabilityId } from '../common/capabilities/lms-offline.capabilities';

/**
 * Source of LMS offline capabilities. OWNER-GRANT-001 is OPEN: until it is
 * decided, role labels create no authority, so this service grants nothing
 * and every operation that needs a capability is refused (deny by default).
 * There is no grant table and no grant route. Tests supply their own stub.
 */
@Injectable()
export class LmsOfflineCapabilityService {
  has(
    _tenantId: string,
    _organizationId: string,
    _actorId: string,
    _capability: LmsOfflineCapabilityId,
  ): Promise<boolean> {
    return Promise.resolve(false);
  }
}
