import { guardianChain } from './access-grants/guardian-context';

/** Version facts a mocked material and school profile must store to match. */
export const PUBLICATION_VERSION = 1;
export const PROFILE_VERSION = 'profile-1';

interface MockGrant {
  id: string;
  organization_id: string;
  material_id: string;
  student_id: string;
  guardian_user_id: string;
  purpose: string;
  projection: string;
}

/** The current approved decision a ceremony would have recorded for a grant. */
export function approvedDecision(grant: MockGrant) {
  const target = {
    materialId: grant.material_id,
    studentId: grant.student_id,
    guardianUserId: grant.guardian_user_id,
    purpose: grant.purpose,
    projection: grant.projection,
    publicationVersion: PUBLICATION_VERSION,
    releaseProfileVersion: PROFILE_VERSION,
  };
  return {
    organization_id: grant.organization_id,
    chain_id: guardianChain({
      materialId: grant.material_id,
      studentId: grant.student_id,
      guardianUserId: grant.guardian_user_id,
      purpose: grant.purpose,
    }),
    state: 'approved',
    record_ref: grant.id,
    effective_from: new Date('2026-01-01T00:00:00Z'),
    effective_until: new Date('2099-01-01T00:00:00Z'),
    request: JSON.stringify({ input: { target } }),
  };
}
