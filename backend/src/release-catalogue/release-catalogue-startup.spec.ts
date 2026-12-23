import 'reflect-metadata';
import { Controller, Delete, Get, Patch, Post, Put } from '@nestjs/common';
import { DiscoveryService, MetadataScanner } from '@nestjs/core';
import { LIST_A_OPERATION_IDS } from '../auth/role-grants/first-school-role.catalogue';
import {
  familyControllersInBuild,
  FamilyRouteInBuild,
} from '../common/department-family-release.helper';
import type { CatalogueEntry } from '../common/release-operation-catalogue.helper';
import {
  BACKEND_ARTIFACT_MEMBER,
  RELEASE_CATALOGUE_ENTRIES,
} from './release-catalogue.entries';
import { WAVE_FAMILY_ENTRIES } from './release-catalogue-wave-family-entries.spec-helper';
import { ReleaseCatalogueStartupService } from './release-catalogue-startup.service';
import {
  buildGateIndex,
  decideCatalogueGate,
} from './release-catalogue-gate.helper';

/**
 * FR-008 (BP-RELEASE-OPERATIONS-001): startup fails closed on a missing,
 * duplicate, unrecognized, cyclic, family-only or wrong-artifact mapping over
 * the bindings compiled into the process; development/test is report-only.
 * US-39.3 independent test: delete one mapping and call that route directly;
 * startup fails and the direct call is denied (BP-BLUEPRINT-0020-R01-AC-001).
 */

const DECORATORS = {
  GET: Get,
  POST: Post,
  PUT: Put,
  PATCH: Patch,
  DELETE: Delete,
} as const;
type Method = keyof typeof DECORATORS;

/** Build one real Nest controller per binding, decorated exactly as Nest would. */
function controllerFor(
  binding: string,
  index: number,
): { metatype: unknown; instance: object } {
  const [method, path] = binding.split(' ') as [Method, string];
  const cls = class {} as {
    new (): object;
    prototype: Record<string, unknown>;
  };
  Object.defineProperty(cls, 'name', { value: `Fixture${index}Controller` });
  const name = 'handle';
  cls.prototype[name] = function handle() {};
  const descriptor = Object.getOwnPropertyDescriptor(cls.prototype, name)!;
  DECORATORS[method](path.replace(/^\/api\/v1/, ''))(
    cls.prototype,
    name,
    descriptor,
  );
  Controller()(cls);
  return { metatype: cls, instance: new cls() };
}

function startup(
  compiledBindings: readonly string[],
  entries: readonly CatalogueEntry[] = RELEASE_CATALOGUE_ENTRIES,
  mounted: readonly { metatype: unknown; instance: object }[] = [],
) {
  const wrappers = [...compiledBindings.map(controllerFor), ...mounted];
  const discovery = {
    getControllers: () => wrappers,
  } as unknown as DiscoveryService;
  return new ReleaseCatalogueStartupService(
    discovery,
    new MetadataScanner(),
    entries,
    [BACKEND_ARTIFACT_MEMBER],
  );
}

const ALL = RELEASE_CATALOGUE_ENTRIES.map((e) => e.binding);
const PRODUCTION = { NODE_ENV: 'production' };
const TEST = { NODE_ENV: 'test' };

describe('FR-008 startup totality over compiled bindings', () => {
  it('FR-008 the shipped catalogue is total over its own compiled release set', () => {
    const report = startup(ALL).check(PRODUCTION);
    expect(report.ok).toBe(true);
    expect(report.findings).toEqual([]);
    expect(report.compiled_count).toBe(ALL.length);
  });

  it('FR-008 BP-BLUEPRINT-0020-R01-AC-001 deleting one mapping fails startup and the direct call is denied', () => {
    const deleted = 'GET /api/v1/sync/conflicts/:table/:id';
    const entries = RELEASE_CATALOGUE_ENTRIES.filter(
      (e) => e.binding !== deleted,
    );
    expect(() => startup(ALL, entries).check(PRODUCTION)).toThrow(
      /RELEASE\.CATALOGUE\.REFUSED.*MISSING_MAPPING/,
    );
    const verdict = decideCatalogueGate({
      binding: deleted,
      index: buildGateIndex(entries),
      admitted: new Set(),
    });
    expect(verdict).toMatchObject({
      allow: false,
      code: 'RELEASE.OPERATION.DISABLED',
      reason: 'UNLISTED_BINDING',
    });
  });

  it.each([
    ['public', 'GET /api/v1/health'],
    ['job/bootstrap', 'POST /api/v1/release-control/activations'],
    ['file/generic sync', 'POST /api/v1/sync/offline-pack'],
    ['recovery', 'GET /api/v1/release-control/receipts'],
  ])(
    'FR-008 BP-BLUEPRINT-0020-R01-AC-001 deleting the %s mapping rejects startup',
    (_label, binding) => {
      const entries = RELEASE_CATALOGUE_ENTRIES.filter(
        (e) => e.binding !== binding,
      );
      expect(() => startup(ALL, entries).check(PRODUCTION)).toThrow(
        /RELEASE\.CATALOGUE\.REFUSED/,
      );
    },
  );

  it('FR-008 an extra compiled route with no entry fails startup in the release artifact', () => {
    expect(() =>
      startup([...ALL, 'GET /api/v1/attendance/sessions']).check(PRODUCTION),
    ).toThrow(/MISSING_MAPPING/);
  });

  it('FR-008 an entry whose binding is not compiled is UNRECOGNIZED and fails startup', () => {
    const compiled = ALL.filter((b) => b !== 'POST /api/v1/contact');
    expect(() => startup(compiled).check(PRODUCTION)).toThrow(
      /UNRECOGNIZED_BINDING/,
    );
  });

  it('FR-008 a duplicate binding fails startup', () => {
    const dup = {
      ...RELEASE_CATALOGUE_ENTRIES[0],
      catalogue_operation_id: 'meta.health.liveness_copy',
    };
    expect(() =>
      startup(ALL, [...RELEASE_CATALOGUE_ENTRIES, dup]).check(PRODUCTION),
    ).toThrow(/DUPLICATE_BINDING/);
  });

  it('FR-008 a wrong-artifact mapping fails startup', () => {
    const entries = RELEASE_CATALOGUE_ENTRIES.map((e, i) =>
      i === 0 ? { ...e, artifact_member: 'edge:mpesa-webhook' } : e,
    );
    expect(() => startup(ALL, entries).check(PRODUCTION)).toThrow(
      /WRONG_ARTIFACT/,
    );
  });

  it('FR-008 a family-only mapping fails startup', () => {
    const entries = RELEASE_CATALOGUE_ENTRIES.map((e, i) =>
      i === 0 ? { ...e, binding: 'GET /api/v1/health/*' } : e,
    );
    expect(() => startup(ALL, entries).check(PRODUCTION)).toThrow(
      /FAMILY_ONLY_BINDING/,
    );
  });

  it('FR-008 a cyclic dependency fails startup', () => {
    const entries = RELEASE_CATALOGUE_ENTRIES.map((e) =>
      e.catalogue_operation_id === 'release.control.admit_manifest'
        ? { ...e, dependencies: ['release.control.rollback_manifest'] }
        : e,
    );
    expect(() => startup(ALL, entries).check(PRODUCTION)).toThrow(
      /CYCLIC_DEPENDENCY/,
    );
  });

  it('FR-008 development and test are report-only and count unmapped bindings', () => {
    const report = startup([
      ...ALL,
      'GET /api/v1/attendance/sessions',
      'GET /api/v1/students',
    ]).check(TEST);
    expect(report.ok).toBe(false);
    expect(report.unmapped_count).toBe(2);
  });

  it('FR-008 a Vercel runtime is release-restricted even when NODE_ENV says test', () => {
    expect(() =>
      startup([...ALL, 'GET /api/v1/students']).check({
        NODE_ENV: 'test',
        VERCEL: '1',
      }),
    ).toThrow();
  });
});

/**
 * Feature 13 FR-003 at startup: with no build allow-list, only an
 * excluded-family operation meeting every condition of (b) may be unrouted.
 * The waves' 22 entries are planted as they are; stand-in controllers declare
 * their routes to the family they belong to and are never mounted.
 */
describe('FR-003 startup check and excluded-family entries', () => {
  const standIns = (prefix: string, offset: number) =>
    WAVE_FAMILY_ENTRIES.filter((e) =>
      e.binding.includes(` /api/v1/${prefix}/`),
    ).map(
      (e, i) =>
        controllerFor(e.binding, offset + i).metatype as { name: string },
    );
  familyControllersInBuild(
    'BP-DEPT-SECURITY-001',
    standIns('security-ops', 1000),
  );
  familyControllersInBuild('BP-DEPT-BOARDING-001', standIns('boarding', 2000));

  // Once a wave merges, the shipped catalogue holds these entries itself: the
  // base is the catalogue without them, so each is planted exactly once.
  const planted = new Set(WAVE_FAMILY_ENTRIES.map((e) => e.binding));
  const base = RELEASE_CATALOGUE_ENTRIES.filter((e) => !planted.has(e.binding));
  const routed = base.map((e) => e.binding);

  const [first, ...rest] = WAVE_FAMILY_ENTRIES;
  const catalogued = [...base, ...WAVE_FAMILY_ENTRIES];
  const withFirst = (change: Partial<CatalogueEntry>) => [
    ...base,
    { ...first, ...change },
    ...rest,
  ];

  /** The bindings the refused startup reports as unrouted. */
  function refusedUnrouted(
    entries: readonly CatalogueEntry[],
    compiled: readonly string[] = routed,
    env: Record<string, string> = PRODUCTION,
  ): string[] {
    const service = startup(compiled, entries);
    expect(() => service.check(env)).toThrow(/RELEASE\.CATALOGUE\.REFUSED/);
    return service
      .report()!
      .findings.filter((f) => f.defect === 'UNRECOGNIZED_BINDING')
      .map((f) => f.subject);
  }

  it('FR-003 startup (i): the restricted runtime starts with the 18 security and 4 boarding entries unrouted', () => {
    expect(WAVE_FAMILY_ENTRIES).toHaveLength(22);
    const report = startup(routed, catalogued).check(PRODUCTION);
    expect(report.findings).toEqual([]);
    expect(report.compiled_count).toBe(routed.length);
    expect(report.entry_count).toBe(catalogued.length);
  });

  it('FR-003 startup (i): a catalogued legacy family door is accepted too', () => {
    class PlantedLegacyController {
      @FamilyRouteInBuild('BP-DEPT-SECURITY-001', PRODUCTION)
      @Post('planted/legacy-door')
      write(): void {}
    }
    Controller()(PlantedLegacyController);
    const wrapper = {
      metatype: PlantedLegacyController,
      instance: new PlantedLegacyController(),
    };
    const door = {
      ...first,
      catalogue_operation_id: 'planted.legacy.door',
      binding: 'POST /api/v1/planted/legacy-door',
    };
    const report = startup(routed, [...base, door], [wrapper]).check(
      PRODUCTION,
    );
    expect(report.findings).toEqual([]);
  });

  it.each<[string, Partial<CatalogueEntry>]>([
    ['enabled by a boot rule', { boot_rule: 'TCB_ONLY' }],
    ['enabled by a boot route', { boot_route_kind: 'HEALTH' }],
    [
      'enabled by a control-plane declaration',
      { control_plane: { kind: 'PREREQUISITE', bindings: [] } },
    ],
    [
      'enabled by a scheduled declaration',
      {
        scheduled_control_plane: {
          purpose: null,
          extra_authority: 'EXACT_JOB_SCHEDULER_CREDENTIAL',
          period_seconds: 60,
          item_idempotency: 'planted',
        },
      },
    ],
    [
      'admissible by requirement id',
      { requirement_id: LIST_A_OPERATION_IDS[0] },
    ],
    [
      'admissible as the release TCB requirement',
      { requirement_id: 'BP-RELEASE-TCB-001' },
    ],
    [
      'admissible as a staging identity row',
      { requirement_id: 'BP-ACCOUNT-AGE-TRANSITION-001' },
    ],
  ])(
    'FR-003 startup (ii): refuses an excluded-family entry that is %s',
    (_what, change) => {
      expect(refusedUnrouted(withFirst(change))).toEqual([first.binding]);
    },
  );

  it('FR-003 startup (ii): refuses one that an admissible operation depends on', () => {
    const listA = new Set<string>(LIST_A_OPERATION_IDS);
    const admitted = base.find((e) => listA.has(e.requirement_id))!;
    const entries = catalogued.map((e) =>
      e.catalogue_operation_id === admitted.catalogue_operation_id
        ? {
            ...e,
            dependencies: [...e.dependencies, first.catalogue_operation_id],
          }
        : e,
    );
    expect(refusedUnrouted(entries)).toEqual([first.binding]);
  });

  it('FR-003 startup (ii): refuses one that the build allow-list names', () => {
    const health = 'GET /api/v1/health';
    const liveness = base.find((e) => e.binding === health)!;
    const unrouted = refusedUnrouted(catalogued, [health], {
      ...PRODUCTION,
      RELEASE_BUILD_ALLOWLIST_JSON: JSON.stringify([
        liveness.catalogue_operation_id,
        first.catalogue_operation_id,
      ]),
    });
    expect(unrouted).toEqual([first.binding]);
  });

  it('FR-003 startup (iii): an unrouted entry of no excluded family still refuses', () => {
    const ghost = {
      ...first,
      catalogue_operation_id: 'planted.no_family',
      binding: 'POST /api/v1/planted/nowhere',
    };
    expect(refusedUnrouted([...catalogued, ghost])).toEqual([ghost.binding]);
    const contact = 'POST /api/v1/contact';
    expect(
      refusedUnrouted(
        catalogued,
        routed.filter((b) => b !== contact),
      ),
    ).toEqual([contact]);
  });

  // One operation, two catalogue entries: the family route and an alias of the
  // same catalogue_operation_id. (b) is about the operation.
  const ALIAS = 'POST /api/v1/planted/alias';
  const OPERATION = 'verifier.family.decide';
  const aliased = (alias: Partial<CatalogueEntry>) => {
    const own = { ...first, catalogue_operation_id: OPERATION };
    return [...base, own, { ...own, binding: ALIAS, ...alias }, ...rest];
  };

  it.each<[string, Partial<CatalogueEntry>, string[]]>([
    [
      'enabled by a boot rule and routed',
      { boot_route_kind: 'HEALTH', boot_rule: 'TCB_ONLY' },
      [...routed, ALIAS],
    ],
    ['routed', {}, [...routed, ALIAS]],
  ])(
    'FR-003 startup (ii): refuses an excluded-family operation whose alias is %s',
    (_what, alias, compiled) => {
      const service = startup(compiled, aliased(alias));
      expect(() => service.check(PRODUCTION)).toThrow(
        /RELEASE\.CATALOGUE\.REFUSED.*verifier\.family\.decide/,
      );
      expect(service.report()!.findings.map((f) => f.subject)).toEqual([
        first.binding,
      ]);
    },
  );

  it('FR-003 startup (ii): refuses it too when the enabled alias has no route either', () => {
    const [, second] = WAVE_FAMILY_ENTRIES;
    const own = { ...first, catalogue_operation_id: OPERATION };
    const unroutedAlias = {
      ...own,
      binding: second.binding,
      boot_rule: 'TCB_ONLY' as const,
      boot_route_kind: 'HEALTH' as const,
    };
    const others = WAVE_FAMILY_ENTRIES.slice(2);
    expect(refusedUnrouted([...base, own, unroutedAlias, ...others])).toEqual([
      first.binding,
      second.binding,
    ]);
  });

  it('FR-003 startup: in development the families are in the build, so nothing is excused', () => {
    const report = startup(routed, catalogued).check(TEST);
    expect(
      report.findings.filter((f) => f.defect === 'UNRECOGNIZED_BINDING'),
    ).toHaveLength(22);
  });
});
