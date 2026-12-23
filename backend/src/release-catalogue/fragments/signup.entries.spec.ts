/**
 * Sign-up wiring: the school-standing read has one exact DISABLED entry that the
 * shared catalogue carries. The five ceremony entries are written but not
 * joined, because no register row describes self sign-up; their routes, like
 * the commercial-policy routes, stay unlisted and refused.
 */
import 'reflect-metadata';
import { LIST_A_OPERATION_IDS } from '../../auth/role-grants/first-school-role.catalogue';
import { CommercialPolicyController } from '../../commercial-policies/commercial-policy.controller';
import {
  authenticationClassFindings,
  PRE_PRINCIPAL_OPERATION_IDS,
} from '../../common/release-operation-authentication-class.helper';
import {
  validateCatalogue,
  validateCatalogueEntry,
} from '../../common/release-operation-catalogue.helper';
import { SchoolStandingController } from '../../school-standing/school-standing.controller';
import { SignupPersonBffController } from '../../signup-integration/signup-person-bff.controller';
import { discoverReleaseControllers } from '../adr007-release-inventory.helper';
import { handlerBindings } from '../release-catalogue-binding.helper';
import {
  buildGateIndex,
  decideCatalogueGate,
} from '../release-catalogue-gate.helper';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue.entries';
import {
  SIGNUP_CATALOGUE_ENTRIES,
  SIGNUP_PROPOSED_REQUIREMENT,
  SIGNUP_UNJOINED_CEREMONY_ENTRIES,
} from './signup.entries';

const joined = SIGNUP_CATALOGUE_ENTRIES;
const unjoined = SIGNUP_UNJOINED_CEREMONY_ENTRIES;
const entries = [...joined, ...unjoined];

const bindingsOf = (
  controllers: Parameters<typeof discoverReleaseControllers>[0],
) =>
  discoverReleaseControllers(controllers)
    .flatMap((controller) =>
      controller.handlers.flatMap((handler) =>
        handlerBindings(controller.metatype, handler),
      ),
    )
    .sort();

const mounted = bindingsOf([
  SignupPersonBffController,
  SchoolStandingController,
]);
const ceremony = bindingsOf([SignupPersonBffController]);
const withoutRow = bindingsOf([CommercialPolicyController]);

describe('sign-up release-catalogue entries', () => {
  it('holds exactly one entry for each mounted sign-up route', () => {
    expect(mounted).toEqual([
      'GET /api/v1/practice/school-standing',
      'GET /api/v1/practice/signup/resume',
      'POST /api/v1/practice/signup/bootstrap',
      'POST /api/v1/practice/signup/confirm',
      'POST /api/v1/practice/signup/register',
      'POST /api/v1/practice/signup/school',
    ]);
    expect(entries.map((entry) => entry.binding).sort()).toEqual(mounted);
  });

  it('passes the catalogue entry, authentication-class and dependency rules', () => {
    expect(entries.flatMap(validateCatalogueEntry)).toEqual([]);
    expect(authenticationClassFindings(entries)).toEqual([]);
    const verdict = validateCatalogue(
      entries,
      mounted.map((binding) => ({ binding, artifact_member: 'backend' })),
      ['backend'],
    );
    expect(verdict.findings).toEqual([]);
  });

  // A release runtime may admit by requirement id, and list A is admitted.
  it('cites no first-school list A row, joined or not', () => {
    const listA = new Set<string>(LIST_A_OPERATION_IDS);
    const signup = [
      ...entries,
      ...RELEASE_CATALOGUE_ENTRIES.filter((entry) =>
        entry.catalogue_operation_id.startsWith('signup.'),
      ),
    ];
    expect(signup.length).toBeGreaterThan(0);
    expect(
      signup
        .filter((entry) => listA.has(entry.requirement_id))
        .map((entry) => entry.catalogue_operation_id),
    ).toEqual([]);
  });

  it('cites the trial row where joined and the proposed id where not, with no boot rule', () => {
    expect(joined.map((entry) => entry.requirement_id)).toEqual([
      'BP-SAAS-TRIAL-001',
    ]);
    expect(unjoined.map((entry) => entry.requirement_id)).toEqual(
      ceremony.map(() => SIGNUP_PROPOSED_REQUIREMENT),
    );
    for (const entry of entries) {
      expect(entry.boot_rule).toBeUndefined();
      expect(entry.boot_route_kind).toBeUndefined();
      expect(entry.control_plane).toBeUndefined();
      expect(entry.scheduled_control_plane).toBeUndefined();
      expect(PRE_PRINCIPAL_OPERATION_IDS).not.toContain(
        entry.catalogue_operation_id,
      );
    }
  });

  it('joins only the standing read to the shared catalogue, unchanged', () => {
    expect(joined).toHaveLength(1);
    expect(unjoined).toHaveLength(5);
    for (const entry of entries) {
      const shared = RELEASE_CATALOGUE_ENTRIES.filter(
        (candidate) =>
          candidate.catalogue_operation_id === entry.catalogue_operation_id ||
          candidate.binding === entry.binding,
      );
      expect(shared).toEqual(joined.includes(entry) ? [entry] : []);
    }
    expect(
      RELEASE_CATALOGUE_ENTRIES.filter(
        (entry) => entry.requirement_id === SIGNUP_PROPOSED_REQUIREMENT,
      ),
    ).toEqual([]);
  });

  it('leaves every route refused: the joined one unadmitted, the rest unlisted', () => {
    const index = buildGateIndex(RELEASE_CATALOGUE_ENTRIES);
    expect(ceremony).toHaveLength(5);
    expect(withoutRow).toHaveLength(4);
    for (const [bindings, reason] of [
      [joined.map((entry) => entry.binding), 'NOT_ADMITTED'],
      [[...ceremony, ...withoutRow], 'UNLISTED_BINDING'],
    ] as const)
      for (const binding of bindings)
        expect([
          binding,
          decideCatalogueGate({ binding, index, admitted: new Set() }),
        ]).toEqual([
          binding,
          expect.objectContaining({
            allow: false,
            code: 'RELEASE.OPERATION.DISABLED',
            reason,
          }),
        ]);
  });
});
