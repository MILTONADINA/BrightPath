/**
 * Feature 41 FR-009.a: the portal asks the capability projection only for ids
 * the projection can emit, and only for ids a non-restricted stack publishes to
 * the role that uses the screen. The product sources are read here and handed to the
 * census, which parses them and returns every ask. An id that reaches an ask
 * through a parameter or a prop must be listed below, with the ask that covers
 * its callers; anything the census cannot read fails the test.
 */
import { TENANT_OWNER_OPERATIONS } from '@brightpath/shared/capabilities';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { census, endpointReaders } from '../../../../../scripts/portal-capability-id-census.mjs';
import { NAV_OPERATION_BINDINGS } from '@/components/navigation/capability-projection/navOperationBindings';
import generated from '../support/capability-ids.generated.json';
import { EMITTABLE_CAPABILITY_IDS, NAMED_ONLY_CAPABILITY_IDS, stagingFor } from '../support/capability-stand-in';

const SRC = path.resolve(__dirname, '../..');

/** Asks whose id arrives from a caller, and what covers that caller. */
const PASSED_THROUGH: Record<string, string> = {
  'components/communication-safety/hooks.ts capability':
    'useCommCapabilities().has calls, moderation and emergency ids only (feature 09 FR-024.a)',
  'components/corrections/CorrectWithReason.tsx props.correctionOperationId': 'CorrectWithReason props',
  // Reason: a route opened by two duties is checked in one helper (opensRoute), which replaces the
  // two entries for filterNavigation and grantRouting. Ledger BM-171.
  // Review: merge-receipts/verifier-portal-finance-approvals-843446f789.json.
  // supervisor ruling 2026-12-23, owner confirms before main
  'components/navigation/capability-projection/navOperationBindings.ts id': 'the two tables and entry ids',
  'components/navigation/capability-projection/useCapabilityProjection.ts operationId': 'useIsOperationAdmitted calls',
  "components/navigation/capability-projection/navOperationBindings.ts TENANT_OWNER_OPERATIONS['school.create']":
    'generated owner list (@brightpath/shared/capabilities), checked below',
  "components/navigation/capability-projection/navOperationBindings.ts TENANT_OWNER_OPERATIONS['school.rename']":
    'generated owner list (@brightpath/shared/capabilities), checked below',
  "components/navigation/capability-projection/navOperationBindings.ts TENANT_OWNER_OPERATIONS['tenant.lifecycle.read']":
    'generated owner list (@brightpath/shared/capabilities), checked below',
  "components/navigation/capability-projection/navOperationBindings.ts TENANT_OWNER_OPERATIONS['tenant.slug.claim']":
    'generated owner list (@brightpath/shared/capabilities), checked below',
  'pages/academic/versions/VersionTransitionAction.tsx props.operation': 'VersionTransitionAction props',
  'pages/admin/role-grants/grant-access.ts operation': 'projectionAdmits calls',
  'pages/alumni/correction/InKindAcceptanceCorrection.tsx props.operationId': 'InKindAcceptanceCorrection props',
  'pages/attendance/correction/AttendanceCommittedMarks.tsx props.operationId': 'AttendanceCommittedMarks props',
  'pages/attendance/correction/AttendanceMarkCorrection.tsx props.operationId': 'AttendanceMarkCorrection props',
};

/**
 * Reviewed exceptions: an id that only a signed profile publishes, as
 * `<id> <role>`, with why that is acceptable. It starts empty.
 */
const SIGNED_PROFILE_ONLY: Record<string, string> = {};

/**
 * Screens a non-restricted stack keeps hidden on purpose, as `<id> <role>`. An
 * entry is a known state, not a pass: it must leave when the id is published.
 */
const HIDDEN_ON_STAGING: Record<string, string> = {
  'BP-TENANT-RESTRICT-001 platform_operator':
    'the restriction routes still carry a role rule (tenant-restriction.controller.ts), so a grant-only operator is not offered the screen until they admit the live grant',
};

/**
 * Screens opened by a school nomination: the projection answers the duty to the
 * named person, whatever their role, so no role's published set lists it. Every
 * entry must be a generated approver duty (checked below).
 */
const NOMINEE_ONLY: Record<string, string> = {
  'BP-CONDUCT-PURPOSE-GRANT-READ-001:APPROVE platform_operator': 'conduct.purpose_grants nominee',
  'BP-CONDUCT-SAFETY-ASSIGNMENT-READ-001:APPROVE platform_operator': 'conduct.safety_appointments nominee',
};

type Role = keyof typeof generated.staging;
const holders = (id: string): Role[] =>
  (Object.keys(generated.roles) as Role[]).filter((role) => (generated.roles[role as keyof typeof generated.roles] as string[]).includes(id));

/** The roles that use the screen asking for `id`; an operator route id has no holder. */
function usersOf(id: string): Role[] {
  const operatorScreen = Object.entries(NAV_OPERATION_BINDINGS)
    .some(([route, bound]) => bound === id && route.startsWith('/platform-admin/'));
  const held = holders(id);
  return operatorScreen || held.length === 0 ? ['platform_operator'] : held;
}

const product = readdirSync(SRC, { recursive: true, encoding: 'utf8' })
  .filter((file) => /\.tsx?$/.test(file) && !/\.(test|spec|d)\.tsx?$/.test(file) && !/(^|\/)(tests|__tests__)\//.test(file));
const files = Object.fromEntries(product.map((file) => [file, readFileSync(path.join(SRC, file), 'utf8')]));

describe('capability ids the portal asks the projection for', () => {
  const found = census(files);

  it('feature 41 BP-UX-SURFACE-AUTHORITY-001 FR-009: every id asked for is one the server can emit', () => {
    expect(found.ids.filter(({ id }) => !EMITTABLE_CAPABILITY_IDS.has(id))).toEqual([]);
  });

  it('feature 41 BP-UX-SURFACE-AUTHORITY-001 FR-009: every id asked for is published on a non-restricted stack to a role that uses the screen', () => {
    const unpublished = [...new Set(found.ids.map(({ id }) => id))]
      // FR-009a: a named grant is published to its holder, and to no role.
      .filter((id) => !NAMED_ONLY_CAPABILITY_IDS.has(id))
      .filter((id) => !usersOf(id).some((role) => stagingFor(role).has(id)))
      .map((id) => `${id} ${usersOf(id).join('+')}`)
      .sort();
    // Equality both ways: a new fault fails, and so does a listed one that is now published.
    expect(unpublished).toEqual(Object.keys({ ...SIGNED_PROFILE_ONLY, ...HIDDEN_ON_STAGING, ...NOMINEE_ONLY }).sort());
    const duties: string[] = Object.values(generated.approver_duties);
    expect(Object.keys(NOMINEE_ONLY).filter((entry) => !duties.includes(entry.split(' ')[0]))).toEqual([]);
  });

  it('feature 41 BP-UX-SURFACE-AUTHORITY-001 FR-009: every ask is read, and every passed-in id is accounted for', () => {
    expect(found.unread).toEqual([]);
    expect(found.passed).toEqual(Object.keys(PASSED_THROUGH).sort());
    // The census is not vacuous: the binding table alone holds this many.
    expect(found.ids.length).toBeGreaterThan(40);
  });

  it('feature 41 BP-UX-SURFACE-AUTHORITY-001 FR-009d: every generated owner id is one the server can emit', () => {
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

  it('feature 41 BP-UX-SURFACE-AUTHORITY-001 FR-009a: a bound id in neither list stays refused, and a named id is no role\'s', () => {
    const planted = census({
      'page.tsx': "useIsOperationAdmitted('invented.school.act');\nuseIsOperationAdmitted('academic.cohort.supersede');",
    });
    expect(planted.ids.map(({ id }) => id).filter((id) => !EMITTABLE_CAPABILITY_IDS.has(id)))
      .toEqual(['invented.school.act', 'academic.cohort.supersede']);
    expect(NAMED_ONLY_CAPABILITY_IDS.size).toBeGreaterThan(0);
    const roles = (Object.keys(generated.staging) as Role[]).filter((role) => !['school_grant_holder', 'school_named_approver'].includes(role));
    expect(roles.flatMap((role) => [...stagingFor(role)]).filter((id) => NAMED_ONLY_CAPABILITY_IDS.has(id))).toEqual([]);
  });
});
