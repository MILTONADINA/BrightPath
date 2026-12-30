import { Injectable } from '@nestjs/common';
import type { AlumniDmCapability } from '../common/capabilities/alumni-directory-mentorship.capabilities';

/**
 * Where feature-45 capability grants come from (stored named school grants,
 * provisional OWNER-GRANT-001). Answers the ADR-006 leaf in which the actor holds the capability, or null.
 */
export const ALUMNI_DM_CAPABILITY_GRANTS = Symbol(
  'ALUMNI_DM_CAPABILITY_GRANTS',
);

export interface AlumniDmCapabilityGrantPort {
  grantedOrganizationId(
    tenantId: string,
    actorUserId: string,
    capability: AlumniDmCapability,
  ): Promise<string | null>;
}

/** Grants nothing. The module binds StoredAlumniDmCapabilityGrants. */
@Injectable()
export class DenyAllAlumniDmCapabilityGrants implements AlumniDmCapabilityGrantPort {
  grantedOrganizationId(): Promise<string | null> {
    return Promise.resolve(null);
  }
}
