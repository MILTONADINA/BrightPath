/**
 * Feature 41 FR-009.a: the committed capability id list is exactly what the two
 * backend sources declare, so no test stand-in can drift from the server.
 *
 * The test reads both sources and the list itself; the generator's parser turns
 * the source texts into ids.
 */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { capabilityIdsFrom, holderIdsFrom, roleIdsFrom, stagingIdsFrom } from '../../../../../scripts/generate-portal-capability-ids.mjs';
import { EMITTABLE_CAPABILITY_IDS, emittable } from '../support/capability-stand-in';

const repository = path.resolve(__dirname, '../../../../..');
const read = (file: string) => readFileSync(path.join(repository, file), 'utf8');

describe('the generated capability id list', () => {
  it('feature 41 BP-UX-SURFACE-AUTHORITY-001 FR-009: lists exactly the ids the role catalogue, the platform routes, the owner list, the school capability list and the approver table declare', () => {
    const catalogue = read('backend/src/auth/role-grants/first-school-role.catalogue.ts');
    const routes = read('backend/src/ux-journeys/platform-operator-operations.helper.ts');
    const admissions = read('backend/src/auth/role-grants/pending-route-admissions.ts');
    const listed = JSON.parse(read('apps/portal/src/tests/support/capability-ids.generated.json')) as {
      capability_ids: string[];
      roles: Record<string, string[]>;
      staging: Record<string, string[]>;
    };
    const owner = read('backend/src/auth/role-grants/tenant-owner-operations.catalogue.ts');
    const school = read('backend/src/auth/role-grants/school-capability.catalogue.ts');
    const approvers = read('backend/src/ux-journeys/record-screen-publication.helper.ts');
    const related = read('backend/src/auth/role-grants/relationship-held-operations.catalogue.ts');
    expect(listed.capability_ids).toEqual(capabilityIdsFrom(catalogue, routes, admissions, owner, school, approvers, related));
    expect(listed.roles).toEqual({ ...roleIdsFrom(catalogue), ...holderIdsFrom(read) });
    expect(listed.staging).toEqual({ ...stagingIdsFrom(read), ...holderIdsFrom(read) });
  });

  it('feature 41 BP-UX-SURFACE-AUTHORITY-001 FR-009: the committed file is what the generator writes', () => {
    const generator = path.join(repository, 'scripts/generate-portal-capability-ids.mjs');
    expect(execFileSync(process.execPath, [generator, '--check'], { encoding: 'utf8' })).toContain('is fresh');
  });

  it('feature 41 BP-UX-SURFACE-AUTHORITY-001 FR-009: the stand-in drops an id the server never emits', () => {
    expect(EMITTABLE_CAPABILITY_IDS.has('BP-ACADEMIC-COHORT-001')).toBe(true);
    expect([...emittable(['BP-ACADEMIC-COHORT-001', 'academic.cohort.supersede'])]).toEqual([
      'BP-ACADEMIC-COHORT-001',
    ]);
  });

  it('feature 41 BP-UX-SURFACE-AUTHORITY-001 FR-009a: a school capability retired from the catalogue leaves the generated list', () => {
    const school = 'backend/src/auth/role-grants/school-capability.catalogue.ts';
    const retired = 'employment.clock.manual';
    const after = read(school).replace(new RegExp(`\\n\\s*'${retired}':[^\\n]*`), '');
    const readAfter = (file: string) => (file === school ? after : read(file));
    const ids = (source: (file: string) => string) =>
      capabilityIdsFrom(
        source('backend/src/auth/role-grants/first-school-role.catalogue.ts'),
        source('backend/src/ux-journeys/platform-operator-operations.helper.ts'),
        source('backend/src/auth/role-grants/pending-route-admissions.ts'),
        source('backend/src/auth/role-grants/tenant-owner-operations.catalogue.ts'),
        source(school),
        source('backend/src/ux-journeys/record-screen-publication.helper.ts'),
        source('backend/src/auth/role-grants/relationship-held-operations.catalogue.ts'),
      );
    expect(holderIdsFrom(read).school_grant_holder).toContain(retired);
    expect(ids(read)).toContain(retired);
    expect(holderIdsFrom(readAfter).school_grant_holder).not.toContain(retired);
    expect(ids(readAfter)).not.toContain(retired);
  });
});
