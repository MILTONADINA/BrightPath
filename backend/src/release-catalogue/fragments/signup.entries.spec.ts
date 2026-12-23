/**
 * Sign-up wiring: one exact DISABLED release-catalogue entry for each mounted
 * sign-up route that a requirement register row describes, each passing the
 * catalogue's own entry rules, and the same entries carried by the shared
 * catalogue. The commercial-policy routes have no register row, so they have no
 * entry and stay unlisted.
 */
import 'reflect-metadata';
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
import { SIGNUP_CATALOGUE_ENTRIES } from './signup.entries';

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

const DENY_ONLY_OR_BOOT = (entry: (typeof entries)[number]) => [
  entry.boot_rule,
  entry.control_plane,
  entry.scheduled_control_plane,
];

const listed = bindingsOf([
  SignupPersonBffController,
  SchoolStandingController,
]);
const withoutRow = bindingsOf([CommercialPolicyController]);

describe('sign-up release-catalogue entries', () => {
  it('holds exactly one entry for each route a register row describes', () => {
    expect(listed).toEqual([
      'GET /api/v1/practice/school-standing',
      'GET /api/v1/practice/signup/resume',
      'POST /api/v1/practice/signup/bootstrap',
      'POST /api/v1/practice/signup/confirm',
      'POST /api/v1/practice/signup/register',
      'POST /api/v1/practice/signup/school',
    ]);
    expect(entries.map((entry) => entry.binding).sort()).toEqual(listed);
  });

  it('passes the catalogue entry, authentication-class and dependency rules', () => {
    expect(entries.flatMap(validateCatalogueEntry)).toEqual([]);
    expect(authenticationClassFindings(entries)).toEqual([]);
    const verdict = validateCatalogue(
      entries,
      listed.map((binding) => ({ binding, artifact_member: 'backend' })),
      ['backend'],
    );
    expect(verdict.findings).toEqual([]);
  });

  it('cites a register row for each, with no boot rule and no control authority', () => {
    expect(
      entries.map((entry) => [entry.binding, entry.requirement_id]).sort(),
    ).toEqual(
      listed.map((binding) => [
        binding,
        binding.endsWith('school-standing')
          ? 'BP-SAAS-TRIAL-001'
          : 'BP-TENANT-PROVISION-001',
      ]),
    );
    for (const entry of entries) {
      expect(entry.boot_rule).toBeUndefined();
      expect(entry.boot_route_kind).toBeUndefined();
      expect(entry.control_plane).toBeUndefined();
    }
  });

  it('is carried unchanged by the shared catalogue, with no id or binding taken twice', () => {
    expect(entries).toHaveLength(6);
    for (const entry of entries) {
      const shared = RELEASE_CATALOGUE_ENTRIES.filter(
        (candidate) =>
          candidate.catalogue_operation_id === entry.catalogue_operation_id ||
          candidate.binding === entry.binding,
      );
      expect(shared).toEqual([entry]);
    }
  });

  // Operation id and boot fields only. The requirement id it cites is still a
  // list A row, so "on no release list" is not yet proven.
  it('BOOTSTRAP(5) gives the school-opening entry no boot or pre-principal admission', () => {
    const open = entries.find(
      (entry) => entry.catalogue_operation_id === 'signup.school.open',
    );
    expect(open).toBeDefined();
    expect(PRE_PRINCIPAL_OPERATION_IDS).not.toContain('signup.school.open');
    expect(DENY_ONLY_OR_BOOT(open!)).toEqual([undefined, undefined, undefined]);
  });

  it('leaves every route refused: nothing admitted, and the unlisted stay unlisted', () => {
    const index = buildGateIndex(RELEASE_CATALOGUE_ENTRIES);
    expect(withoutRow).toHaveLength(4);
    for (const [bindings, reason] of [
      [listed, 'NOT_ADMITTED'],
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
