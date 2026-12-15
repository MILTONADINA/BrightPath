import { profileEvidenceFindings } from './profile-evidence-admission.helper';
import {
  testProfileBody,
  testProfileContract,
  testPublicationScope,
} from './testing/release-authority.fixtures';

/** Preserve the scope gate: a driver cannot switch the boot-pinned contract. */
it('a single boot-pinned contract cannot admit both PUBLICATION and SCHOOL scopes', () => {
  const schoolScope = {
    kind: 'SCHOOL' as const,
    tenant_id: 'practice-tenant',
    leaf_school_id: 'practice-school',
  };
  const schoolContract = { ...testProfileContract(), scope: schoolScope };
  const school = {
    ...testProfileBody(schoolContract.artifact_manifest_digest),
    scope: schoolScope,
  };
  const publication = {
    ...school,
    cohort: null,
    scope: testPublicationScope(),
  };
  const publicationContract = {
    ...schoolContract,
    scope: publication.scope,
  };
  const now = new Date('2026-06-01T00:00:00Z');
  expect(
    profileEvidenceFindings(
      school,
      schoolContract,
      schoolContract.catalogue_digest,
      now,
    ),
  ).not.toContain('TAGGED_SCOPE_MISMATCH');
  expect(
    profileEvidenceFindings(
      publication,
      schoolContract,
      schoolContract.catalogue_digest,
      now,
    ),
  ).toContain('TAGGED_SCOPE_MISMATCH');
  expect(
    profileEvidenceFindings(
      school,
      publicationContract,
      schoolContract.catalogue_digest,
      now,
    ),
  ).toContain('TAGGED_SCOPE_MISMATCH');
});
