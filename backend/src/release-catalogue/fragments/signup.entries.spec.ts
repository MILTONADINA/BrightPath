/**
 * Sign-up wiring: each mounted sign-up route has one exact DISABLED entry that
 * the shared catalogue carries. The five ceremony entries cite a requirement
 * whose register row the owner has not yet added (INV-AUTHZ-566 pending list);
 * no release list names it. The commercial-policy routes stay unlisted.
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
import { SignupSchoolOfferController } from '../../signup-integration/signup-school-offer.controller';
import { discoverReleaseControllers } from '../adr007-release-inventory.helper';
import { releaseLists } from '../release-catalogue-excluded-family.helper';
import { handlerBindings } from '../release-catalogue-binding.helper';
import {
  buildGateIndex,
  decideCatalogueGate,
} from '../release-catalogue-gate.helper';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue.entries';
import {
  SIGNUP_CATALOGUE_ENTRIES,
  SIGNUP_PROPOSED_REQUIREMENT,
} from './signup.entries';

const entries = SIGNUP_CATALOGUE_ENTRIES;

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
  SignupSchoolOfferController,
]);
const ceremony = bindingsOf([SignupPersonBffController]);
const withoutRow = bindingsOf([CommercialPolicyController]);

describe('sign-up release-catalogue entries', () => {
  it('holds exactly one entry for each mounted sign-up route', () => {
    expect(mounted).toEqual([
      'GET /api/v1/practice/school-offer',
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

  it('cites the trial row for standing and the proposed id elsewhere, with no boot rule', () => {
    expect(entries.map((entry) => entry.requirement_id)).toEqual([
      'BP-SAAS-TRIAL-001',
      SIGNUP_PROPOSED_REQUIREMENT,
      ...ceremony.map(() => SIGNUP_PROPOSED_REQUIREMENT),
    ]);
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

  it('BOOTSTRAP(5) puts the school-opening entry on no release list', () => {
    const open = entries.find(
      (entry) => entry.catalogue_operation_id === 'signup.school.open',
    );
    expect(open?.requirement_id).toBe(SIGNUP_PROPOSED_REQUIREMENT);
    expect(releaseLists().requirementIds).not.toContain(
      SIGNUP_PROPOSED_REQUIREMENT,
    );
    expect(releaseLists().operationIds).not.toContain('signup.school.open');
  });

  it('joins all seven to the shared catalogue, unchanged', () => {
    expect(entries).toHaveLength(7);
    for (const entry of entries) {
      const shared = RELEASE_CATALOGUE_ENTRIES.filter(
        (candidate) =>
          candidate.catalogue_operation_id === entry.catalogue_operation_id ||
          candidate.binding === entry.binding,
      );
      expect(shared).toEqual([entry]);
    }
    expect(
      RELEASE_CATALOGUE_ENTRIES.filter(
        (entry) => entry.requirement_id === SIGNUP_PROPOSED_REQUIREMENT,
      ).map((entry) => entry.binding),
    ).toHaveLength(ceremony.length + 1);
  });

  it('leaves every route refused: the listed ones unadmitted, the rest unlisted', () => {
    const index = buildGateIndex(RELEASE_CATALOGUE_ENTRIES);
    expect(ceremony).toHaveLength(5);
    expect(withoutRow).toHaveLength(4);
    for (const [bindings, reason] of [
      [entries.map((entry) => entry.binding), 'NOT_ADMITTED'],
      [withoutRow, 'UNLISTED_BINDING'],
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
