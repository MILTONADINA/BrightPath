import { Injectable } from '@nestjs/common';
import type { ActivityCapability } from '../common/capabilities/activities.capabilities';
import type { ActivityOperationId } from './activities-operations';

/** One capability per effectful activity operation (no role label is consulted). */
export const ACTIVITY_OPERATION_CAPABILITY: Readonly<
  Record<ActivityOperationId, ActivityCapability>
> = {
  ACTIVITY_EVENT_SCHEDULE: 'activity.event.schedule',
  ACTIVITY_PARTICIPATION_RECORD: 'activity.participation.record',
  ACTIVITY_PARTICIPATION_WITHDRAW: 'activity.participation.withdraw',
  ACTIVITY_RESULT_RECORD: 'activity.result.record',
  ACTIVITY_RESULT_CORRECT: 'activity.result.correct',
  ACTIVITY_RECOGNITION_PUBLISH: 'activity.recognition.publish',
  ACTIVITY_RECOGNITION_WITHDRAW: 'activity.recognition.withdraw',
  ACTIVITY_MEDIA_PUBLISH: 'activity.media.publish',
  ACTIVITY_MEDIA_WITHDRAW: 'activity.media.withdraw',
  ACTIVITY_EVENT_LIST: 'activity.event.read',
  ACTIVITY_PARTICIPATION_LIST: 'activity.participation.read',
  ACTIVITY_RESULT_LIST: 'activity.result.read',
};

/**
 * Where capability grants come from (OWNER-GRANT-001 is open: no grant routes and
 * no per-feature grant table exist). Answers the school leaf in which the actor
 * holds the capability, or null when it is not granted.
 */
export const ACTIVITY_CAPABILITY_GRANTS = Symbol('ACTIVITY_CAPABILITY_GRANTS');

export interface ActivityCapabilityGrantPort {
  grantedOrganizationId(
    tenantId: string,
    actorUserId: string,
    capability: ActivityCapability,
  ): Promise<string | null>;
}

/** Default source: nothing is granted until an owner-approved grant source replaces it. */
@Injectable()
export class DenyAllActivityCapabilityGrants implements ActivityCapabilityGrantPort {
  grantedOrganizationId(): Promise<string | null> {
    return Promise.resolve(null);
  }
}
