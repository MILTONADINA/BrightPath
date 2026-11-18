import { Injectable } from '@nestjs/common';
import type { LmsDiscussionCapabilityId } from '../common/capabilities/lms-discussion.capabilities';

/**
 * Source of LMS discussion and unlocking capabilities (feature 67). OWNER-
 * GRANT-001 is OPEN: until it is decided, role labels and teacher titles
 * create no authority, so this service grants no capability from any source
 * and every operation that needs one is refused. There is no grant table and
 * no grant route. Tests supply their own stub.
 */
@Injectable()
export class LmsDiscussionCapabilityService {
  /** Whether the actor currently holds the capability in this school. */
  has(
    _tenantId: string,
    _organizationId: string,
    _actorId: string,
    _capability: LmsDiscussionCapabilityId,
  ): Promise<boolean> {
    return Promise.resolve(false);
  }

  /** The schools of the tenant in which the actor holds the capability. */
  organizationsWith(
    _tenantId: string,
    _actorId: string,
    _capability: LmsDiscussionCapabilityId,
  ): Promise<string[]> {
    return Promise.resolve([]);
  }
}
