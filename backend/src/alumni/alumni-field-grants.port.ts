import { Injectable } from '@nestjs/common';
import type {
  DirectoryPurpose,
  FieldGrant,
} from '../common/graph-alumni-directory-mentorship-policy-helper';

/**
 * Field-visibility and purpose grants are owned by feature 50
 * (BPB-ALUMNI-PROFILE-CONSENT: alumni_field_visibility_grants,
 * alumni_purpose_grants, alumni_directory_states). Those tables are not on dev,
 * so feature 45 reads them through this port. The default reader answers "no
 * grant" for everyone: the directory is private by default (FR-003) and no
 * legacy flag (is_contactable) is read as consent (LB-08-MATRIX-QUESTIONS).
 */
export const ALUMNI_FIELD_GRANTS = Symbol('ALUMNI_FIELD_GRANTS');

export interface AlumniDiscoveryRecord {
  alumniId: string;
  grants: FieldGrant[];
  /** Directory state is not PUBLISHED, or discovery is suspended (compromise). */
  discoverySuspended: boolean;
}

export interface AlumniFieldGrantPort {
  /** Current grants + discovery state, re-read at every boundary (never cached). */
  discoveryRecords(
    tenantId: string,
    organizationId: string,
    alumniIds: readonly string[],
    at: Date,
  ): Promise<Map<string, AlumniDiscoveryRecord>>;

  /** The current purpose grant reference for an alumnus, or null (default none). */
  currentPurposeGrant(
    tenantId: string,
    organizationId: string,
    alumniId: string,
    purpose: DirectoryPurpose,
    at: Date,
  ): Promise<string | null>;
}

@Injectable()
export class NoGrantsAlumniFieldGrantReader implements AlumniFieldGrantPort {
  discoveryRecords(): Promise<Map<string, AlumniDiscoveryRecord>> {
    return Promise.resolve(new Map<string, AlumniDiscoveryRecord>());
  }

  currentPurposeGrant(): Promise<string | null> {
    return Promise.resolve(null);
  }
}
