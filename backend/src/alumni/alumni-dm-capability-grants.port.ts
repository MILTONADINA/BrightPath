import { Injectable } from '@nestjs/common';
import type { AlumniDmCapability } from '../common/capabilities/alumni-directory-mentorship.capabilities';

/**
 * Where feature-45 capability grants come from. OWNER-GRANT-001 is open: no
 * grant routes or grant table exist, so the default source grants nothing.
 * Answers the ADR-006 leaf in which the actor holds the capability, or null.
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

/** Default source: nothing is granted until an owner-approved grant source replaces it. */
@Injectable()
export class DenyAllAlumniDmCapabilityGrants implements AlumniDmCapabilityGrantPort {
  grantedOrganizationId(): Promise<string | null> {
    return Promise.resolve(null);
  }
}
