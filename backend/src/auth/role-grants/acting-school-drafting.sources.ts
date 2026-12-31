/**
 * The drafting sources of the governed records (feature 03 FR-018, feature 62
 * SR-009): each answers the acting school only, from a live stored grant.
 */
import { Injectable, Scope, type FactoryProvider } from '@nestjs/common';
import type { ActivityCapabilityGrantPort } from '../../activities/activities-capability-grants.port';
import type { ActivityCapability } from '../../common/capabilities/activities.capabilities';
import type {
  DepartmentCapabilityGrant,
  DepartmentCapabilityGrantSource,
} from '../../departments/department-capability.guard';
import type { SchoolRecordDrafters } from '../../departments/school-records/school-record.types';
import { ActingSchoolCapabilities } from './acting-school-capability.helper';

@Injectable({ scope: Scope.REQUEST })
export class ActingSchoolActivityGrants implements ActivityCapabilityGrantPort {
  constructor(private readonly acting: ActingSchoolCapabilities) {}

  grantedOrganizationId(
    tenantId: string,
    actorUserId: string,
    capability: ActivityCapability,
  ): Promise<string | null> {
    return this.acting.heldAt(tenantId, actorUserId, capability);
  }
}

@Injectable({ scope: Scope.REQUEST })
export class ActingSchoolDepartmentGrants implements DepartmentCapabilityGrantSource {
  constructor(private readonly acting: ActingSchoolCapabilities) {}

  async grantsFor(
    tenantId: string,
    actorUserId: string,
  ): Promise<readonly DepartmentCapabilityGrant[]> {
    const school = await this.acting.heldAt(
      tenantId,
      actorUserId,
      'department.manage',
    );
    return school
      ? [{ capability: 'department.manage', organization_id: school }]
      : [];
  }
}

/** A drafting port answered by one named school capability. */
export function actingSchoolDrafters(
  token: string | symbol,
  capability: string,
): FactoryProvider<SchoolRecordDrafters> {
  return {
    provide: token,
    scope: Scope.REQUEST,
    inject: [ActingSchoolCapabilities],
    useFactory: (acting: ActingSchoolCapabilities): SchoolRecordDrafters => ({
      async draftingSchools(tenantId, actorUserId) {
        const school = await acting.heldAt(tenantId, actorUserId, capability);
        return school ? [school] : [];
      },
    }),
  };
}
