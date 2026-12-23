/**
 * Feature 41 FR-009.a: the portal asks the capability projection only for ids
 * the projection can emit. The product sources are read here and handed to the
 * census, which parses them and returns every ask. An id that reaches an ask
 * through a parameter or a prop must be listed below, with the ask that covers
 * its callers; anything the census cannot read fails the test.
 */
import { TENANT_OWNER_OPERATIONS } from '@brightpath/shared/capabilities';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { BINDING_TABLE, census, endpointReaders } from '../../../../../scripts/portal-capability-id-census.mjs';
import { EMITTABLE_CAPABILITY_IDS } from '../support/capability-stand-in';

const SRC = path.resolve(__dirname, '../..');

/** Asks whose id arrives from a caller, and what covers that caller. */
const PASSED_THROUGH: Record<string, string> = {
  'components/corrections/CorrectWithReason.tsx props.correctionOperationId': 'CorrectWithReason props',
  'components/navigation/capability-projection/filterNavigation.ts operationIdOf()': 'the table and entry ids',
  'components/navigation/capability-projection/grantRouting.ts operationId': BINDING_TABLE,
  'components/navigation/capability-projection/useCapabilityProjection.ts operationId': 'useIsOperationAdmitted calls',
  "components/navigation/capability-projection/navOperationBindings.ts TENANT_OWNER_OPERATIONS['school.rename']":
    'generated owner list (@brightpath/shared/capabilities), checked below',
  "components/navigation/capability-projection/navOperationBindings.ts TENANT_OWNER_OPERATIONS['tenant.slug.claim']":
    'generated owner list (@brightpath/shared/capabilities), checked below',
  'pages/academic/versions/VersionTransitionAction.tsx props.operation': 'VersionTransitionAction props',
  'pages/admin/role-grants/grant-access.ts operation': 'projectionAdmits calls',
  'pages/alumni/correction/InKindAcceptanceCorrection.tsx props.operationId': 'InKindAcceptanceCorrection props',
  'pages/attendance/correction/AttendanceCommittedMarks.tsx props.operationId': 'AttendanceCommittedMarks props',
  'pages/attendance/correction/AttendanceMarkCorrection.tsx props.operationId': 'AttendanceMarkCorrection props',
};

const product = readdirSync(SRC, { recursive: true, encoding: 'utf8' })
  .filter((file) => /\.tsx?$/.test(file) && !/\.(test|spec|d)\.tsx?$/.test(file) && !/(^|\/)(tests|__tests__)\//.test(file));
const files = Object.fromEntries(product.map((file) => [file, readFileSync(path.join(SRC, file), 'utf8')]));

describe('capability ids the portal asks the projection for', () => {
  const found = census(files);

  it('feature 41 BP-UX-SURFACE-AUTHORITY-001 FR-009: every id asked for is one the server can emit', () => {
    expect(found.ids.filter(({ id }) => !EMITTABLE_CAPABILITY_IDS.has(id))).toEqual([]);
  });

  it('feature 41 BP-UX-SURFACE-AUTHORITY-001 FR-009: every ask is read, and every passed-in id is accounted for', () => {
    expect(found.unread).toEqual([]);
    expect(found.passed).toEqual(Object.keys(PASSED_THROUGH).sort());
    // The census is not vacuous: the binding table alone holds this many.
    expect(found.ids.length).toBeGreaterThan(40);
  });

  it('feature 41 BP-UX-SURFACE-AUTHORITY-001 FR-009b: every generated owner id is one the server can emit', () => {
    const owner = Object.values(TENANT_OWNER_OPERATIONS);
    expect(owner.length).toBeGreaterThan(0);
    expect(owner.filter((id) => !EMITTABLE_CAPABILITY_IDS.has(id))).toEqual([]);
  });

  it('feature 41 BP-UX-SURFACE-AUTHORITY-001 FR-009: only the projection client reads the endpoint', () => {
    expect(endpointReaders(files)).toEqual(['components/navigation/capability-projection/capabilityProjectionClient.ts']);
  });

  it('feature 41 BP-UX-SURFACE-AUTHORITY-001 FR-009: the census reports an id the server never emits and an ask it cannot read', () => {
    const planted = census({
      'ids.ts': "export const COHORT = 'academic.cohort.supersede';",
      'page.tsx': "import { COHORT } from './ids';\nuseIsOperationAdmitted(COHORT);\nuseIsOperationAdmitted(buildId());",
    });
    expect(planted.ids).toEqual([{ id: 'academic.cohort.supersede', at: 'page.tsx:2' }]);
    expect(planted.unread).toEqual(['page.tsx:3 buildId()']);
  });
});
