import 'reflect-metadata';
import { Controller, Get, Post } from '@nestjs/common';
import type { DepartmentFamilyId } from '../common/capabilities/department-policy.capabilities';
import { FamilyRouteInBuild } from '../common/department-family-release.helper';
import {
  catalogueSurvival,
  familyRouteOwners,
  type ReleaseBuildView,
  type ReleaseLists,
  type SurvivalEntry,
} from './release-catalogue-excluded-family.helper';

/**
 * Feature 13 FR-003 (a) and (b) on planted builds and catalogue entries: what
 * the route contract and the startup check refuse and what they let through.
 */

const FAMILY_ROUTE = 'POST /api/v1/planted/boarding/decisions';
const LEGACY_ROUTE = 'POST /api/v1/planted/security/legacy';
const PLAIN_ROUTE = 'GET /api/v1/planted/students';
const ADMISSIBLE = 'BP-PLANTED-ADMISSIBLE-001';
const UNLISTED = 'BP-PLANTED-FAMILY-001';

function build(
  overrides: Partial<ReleaseBuildView> = {},
  plainRouted = true,
): ReleaseBuildView {
  const plain: [string, string] = [PLAIN_ROUTE, 'StudentsController.list'];
  return {
    unrestricted: new Map([
      [FAMILY_ROUTE, 'PlantedBoardingController.decide'],
      [LEGACY_ROUTE, 'PlantedSecurityController.legacy'],
      plain,
    ]),
    release: new Map(plainRouted ? [plain] : []),
    familyControllers: new Map<DepartmentFamilyId, Set<{ name: string }>>([
      [
        'BP-DEPT-BOARDING-001',
        new Set([{ name: 'PlantedBoardingController' }]),
      ],
    ]),
    familyHandlers: new Map<DepartmentFamilyId, Set<string>>([
      ['BP-DEPT-SECURITY-001', new Set(['PlantedSecurityController.legacy'])],
    ]),
    familyInBuild: () => false,
    ...overrides,
  };
}

function entry(
  id: string,
  binding: string,
  extra: Partial<SurvivalEntry> = {},
): SurvivalEntry {
  return {
    catalogue_operation_id: id,
    binding,
    requirement_id: UNLISTED,
    dependencies: [],
    ...extra,
  };
}

const lists = (operationIds: string[] = []): ReleaseLists => ({
  requirementIds: new Set([ADMISSIBLE]),
  operationIds: new Set(operationIds),
});

const family = (extra: Partial<SurvivalEntry> = {}) =>
  entry('planted.family.decide', FAMILY_ROUTE, extra);
const plain = (extra: Partial<SurvivalEntry> = {}) =>
  entry('planted.students.list', PLAIN_ROUTE, extra);

describe('FR-003 release catalogue against the release build', () => {
  describe('an excluded-family operation that is enabled fails', () => {
    it.each<[string, Partial<SurvivalEntry>]>([
      ['a manifest-independent boot rule', { boot_rule: 'TCB_ONLY' }],
      ['a pre-principal boot rule', { boot_rule: 'PRE_PRINCIPAL_THROTTLED' }],
      ['a provider boot rule', { boot_rule: 'PROVIDER_AUTHENTICATED' }],
      [
        'a boot route',
        { boot_route_kind: 'CALLBACK', boot_rule: 'MANIFEST_ADMITTED' },
      ],
      [
        'a control-plane declaration',
        { control_plane: { kind: 'PREREQUISITE', bindings: [] } },
      ],
      [
        'a scheduled declaration',
        {
          scheduled_control_plane: {
            purpose: null,
            extra_authority: 'EXACT_JOB_SCHEDULER_CREDENTIAL',
            period_seconds: 60,
            item_idempotency: 'planted',
          },
        },
      ],
    ])('FR-003 planted (i): refused with %s', (_what, extra) => {
      expect(
        catalogueSurvival([family(extra)], build(), lists()).refused,
      ).toEqual(['planted.family.decide EXCLUDED_FAMILY_ENABLED']);
    });
  });

  it('FR-003 planted (ii): a disabled excluded-family operation whose requirement id a release list admits fails', () => {
    const result = catalogueSurvival(
      [family({ requirement_id: ADMISSIBLE })],
      build(),
      lists(),
    );
    expect(result.refused).toEqual([
      'planted.family.decide EXCLUDED_FAMILY_ADMISSIBLE',
    ]);
  });

  it('FR-003 planted (iii): a disabled, unlisted, not admissible excluded-family operation passes without being routed', () => {
    const result = catalogueSurvival(
      [
        family({ boot_rule: 'MANIFEST_ADMITTED' }),
        entry('planted.legacy.write', LEGACY_ROUTE),
        plain({ requirement_id: ADMISSIBLE }),
      ],
      build(),
      lists(),
    );
    expect(result).toEqual({
      missing: [],
      excluded: [FAMILY_ROUTE, LEGACY_ROUTE],
      refused: [],
      exempt: [FAMILY_ROUTE, LEGACY_ROUTE],
    });
  });

  it('FR-003: a binding is exempt only if every operation on it meets (b)', () => {
    const result = catalogueSurvival(
      [
        family(),
        entry('planted.family.alias', FAMILY_ROUTE, {
          requirement_id: ADMISSIBLE,
        }),
        entry('planted.legacy.write', LEGACY_ROUTE),
      ],
      build(),
      lists(),
    );
    expect(result.exempt).toEqual([LEGACY_ROUTE]);
  });

  it.each([
    ['admissible', ADMISSIBLE],
    ['not admissible', UNLISTED],
  ])(
    'FR-003 planted (iv): a %s operation of no family that the release build lacks is missing, as before',
    (_what, requirement_id) => {
      const result = catalogueSurvival(
        [plain({ requirement_id })],
        build({}, false),
        lists(),
      );
      expect(result.missing).toEqual([PLAIN_ROUTE]);
      expect(result.excluded).toEqual([]);
    },
  );

  it('FR-003: a catalogued binding routed in neither build is missing', () => {
    const ghost = 'GET /api/v1/planted/nowhere';
    const result = catalogueSurvival(
      [entry('planted.ghost', ghost)],
      build(),
      lists(),
    );
    expect(result.missing).toEqual([ghost]);
  });

  it('FR-003: an operation of a family the build admits is not excused when the release build lacks it', () => {
    const result = catalogueSurvival(
      [family(), entry('planted.legacy.write', LEGACY_ROUTE)],
      build({ familyInBuild: () => true }),
      lists(),
    );
    expect(result.missing).toEqual([FAMILY_ROUTE, LEGACY_ROUTE]);
    expect(result.excluded).toEqual([]);
  });

  it.each<[string, Partial<SurvivalEntry>, string[]]>([
    [
      'enabled on another route that the build lacks',
      { binding: 'job:planted-alias', boot_rule: 'TCB_ONLY' },
      ['EXCLUDED_FAMILY_ENABLED'],
    ],
    ['routed elsewhere', { binding: PLAIN_ROUTE }, ['EXCLUDED_FAMILY_ROUTED']],
    [
      'enabled and routed elsewhere',
      {
        binding: PLAIN_ROUTE,
        control_plane: { kind: 'PREREQUISITE', bindings: [] },
      },
      ['EXCLUDED_FAMILY_ENABLED', 'EXCLUDED_FAMILY_ROUTED'],
    ],
  ])(
    'FR-003: an excluded-family operation whose alias is %s fails as an operation',
    (_what, alias, reasons) => {
      const result = catalogueSurvival(
        [family(), family(alias)],
        build(),
        lists(),
      );
      expect(result.refused).toEqual(
        reasons.map((reason) => `planted.family.decide ${reason}`),
      );
      expect(result.exempt).toEqual([]);
    },
  );

  it('FR-003: an excluded-family operation named by a release list or profile fails', () => {
    expect(
      catalogueSurvival([family()], build(), lists(['planted.family.decide']))
        .refused,
    ).toEqual(['planted.family.decide EXCLUDED_FAMILY_LISTED']);
  });

  it.each<[string, SurvivalEntry, string[]]>([
    [
      'an admissible operation',
      plain({
        requirement_id: ADMISSIBLE,
        dependencies: ['planted.middle'],
      }),
      [],
    ],
    [
      'a listed operation',
      plain({ dependencies: ['planted.middle'] }),
      ['planted.students.list'],
    ],
  ])(
    'FR-003: an excluded-family operation that %s depends on, at any depth, fails',
    (_what, root, listed) => {
      const middle = entry('planted.middle', 'job:planted-middle', {
        dependencies: ['planted.family.decide'],
      });
      expect(
        catalogueSurvival([root, middle, family()], build(), lists(listed))
          .refused,
      ).toEqual(['planted.family.decide EXCLUDED_FAMILY_LISTED']);
    },
  );
});

describe('FR-003 family routes of the release build alone', () => {
  it('FR-003: finds every declared family route and each withheld legacy door, and nothing else', () => {
    @Controller('planted/boarding')
    class OwnedController {
      @Post('decisions')
      decide(): void {}
    }
    @Controller('planted')
    class LegacyHost {
      @FamilyRouteInBuild('BP-DEPT-SECURITY-001', { NODE_ENV: 'production' })
      @Post('legacy')
      withheld(): void {}

      @Get('kept')
      stillRouted(): void {}
    }
    const owners = familyRouteOwners(
      {
        familyControllers: new Map<DepartmentFamilyId, Set<{ name: string }>>([
          [
            'BP-DEPT-BOARDING-001',
            new Set([OwnedController, { name: 'NotAClass' }]),
          ],
        ]),
        familyHandlers: new Map<DepartmentFamilyId, Set<string>>([
          [
            'BP-DEPT-SECURITY-001',
            new Set([
              'LegacyHost.withheld',
              'LegacyHost.stillRouted',
              'LegacyHost.absent',
              'ElsewhereController.withheld',
            ]),
          ],
        ]),
      },
      [
        { metatype: undefined, handlers: [] },
        { metatype: LegacyHost, handlers: [] },
      ],
    );
    expect([...owners]).toEqual([
      ['POST /api/v1/planted/boarding/decisions', 'OwnedController.handler'],
      ['POST /api/v1/planted/legacy', 'LegacyHost.withheld'],
    ]);
  });
});
