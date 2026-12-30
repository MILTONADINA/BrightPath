import 'reflect-metadata';
import {
  GUARDS_METADATA,
  METHOD_METADATA,
  PATH_METADATA,
} from '@nestjs/common/constants';
import { RequestMethod } from '@nestjs/common';
import {
  assertFamilyRouteAdmitted,
  familyStateOf,
  isFamilyAdmitted,
  resolveRouteFamily,
} from './family-route-admission.helper';
import { FamilyRouteAdmissionGuard } from './family-route-admission.guard';
import { FamilyRouteAdmissionMiddleware } from './family-route-admission.middleware';
import {
  ActiveReleaseProfile,
  UNSIGNED_EMPTY_RELEASE_PROFILE,
} from './active-release-profile';
import { DomainException } from './errors/domain.exception';
import type { CoverageFamilyRow } from './graph-full-platform-coverage-policy-helper';
import { UniversityModule } from '../university/university.module';
import { UniversityExamsModule } from '../university/university-exams.module';
import { TvetModule } from '../tvet/tvet.module';
import { TvetAssessorQualificationController } from '../tvet/tvet-assessor-qualification.controller';
import { TvetPlacementRecordController } from '../tvet/tvet-placement-record.controller';
import { MiscModule } from '../misc/misc.module';
import { MiscTvetEquipmentController } from '../misc/misc-tvet-equipment.controller';

type Ctor = new (...args: never[]) => unknown;

function routesOf(
  controllers: readonly Ctor[],
): Array<{ method: string; path: string }> {
  const routes: Array<{ method: string; path: string }> = [];
  for (const ctrl of controllers) {
    const base = String(Reflect.getMetadata(PATH_METADATA, ctrl) ?? '');
    for (const name of Object.getOwnPropertyNames(ctrl.prototype)) {
      const handler = (ctrl.prototype as Record<string, unknown>)[name];
      if (name === 'constructor' || typeof handler !== 'function') continue;
      const sub = Reflect.getMetadata(PATH_METADATA, handler) as
        string | string[] | undefined;
      if (sub === undefined) continue;
      const verb = Reflect.getMetadata(
        METHOD_METADATA,
        handler,
      ) as RequestMethod;
      for (const p of Array.isArray(sub) ? sub : [sub]) {
        routes.push({
          method: RequestMethod[verb],
          path: `/api/v1/${base}/${p}`.replace(/\/+/g, '/'),
        });
      }
    }
  }
  return routes;
}

function controllersOf(mod: unknown): Ctor[] {
  return (Reflect.getMetadata('controllers', mod as object) ?? []) as Ctor[];
}

function tertiaryRoutes(): Array<{ method: string; path: string }> {
  return routesOf([
    ...controllersOf(UniversityModule),
    ...controllersOf(UniversityExamsModule),
    ...controllersOf(TvetModule),
    MiscTvetEquipmentController,
  ]);
}

const SIGNED_TERTIARY: ActiveReleaseProfile = {
  profileId: 'TEST_FIXTURE',
  signed: true,
  rows: [{ familyId: 'BP-TERTIARY' }],
  admittedLevels: [],
};

const EVIDENCED_TERTIARY: readonly CoverageFamilyRow[] = [
  {
    familyId: 'BP-TERTIARY',
    state: 'EVIDENCED',
    outstandingOutcomes: [],
    evidenceRefs: ['TEST_FIXTURE'],
  },
];

const METHODS = ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'];

function expectRefused(
  middleware: FamilyRouteAdmissionMiddleware,
  method: string,
  url: string,
): string {
  const next = jest.fn();
  let body = '';
  try {
    middleware.use(
      { method, originalUrl: url, url } as never,
      {} as never,
      next,
    );
    throw new Error(`admitted ${method} ${url}`);
  } catch (e) {
    expect(e).toBeInstanceOf(DomainException);
    const ex = e as DomainException;
    expect(ex.getStatus()).toBe(404);
    body = JSON.stringify(ex.getResponse());
  }
  expect(next).not.toHaveBeenCalled();
  return body;
}

describe('feature 61 FR-003 / US-61.1 family route admission', () => {
  // FR-009: the refusals below are those of a release-restricted runtime. The
  // other direction is family-route-admission.tertiary-ruling.spec.ts.
  const jestNodeEnv = process.env.NODE_ENV;
  beforeAll(() => {
    process.env.NODE_ENV = 'production';
  });
  afterAll(() => {
    process.env.NODE_ENV = jestNodeEnv;
  });

  it('US-61.1: university and tvet routes map to BP-TERTIARY, which the register holds as LATER_TRANCHE', () => {
    const routes = tertiaryRoutes();
    expect(routes.length).toBeGreaterThan(20);
    expect(
      routes.filter((r) => resolveRouteFamily(r.path) !== 'BP-TERTIARY'),
    ).toEqual([]);
    expect(familyStateOf('BP-TERTIARY')).toBe('LATER_TRANCHE');
  });

  it('FR-003: a LATER_TRANCHE family is refused for every HTTP method under the unsigned profile', () => {
    const middleware = new FamilyRouteAdmissionMiddleware(
      UNSIGNED_EMPTY_RELEASE_PROFILE,
    );
    const bodies = new Set<string>();
    for (const r of tertiaryRoutes()) {
      expect(
        isFamilyAdmitted(
          resolveRouteFamily(r.path),
          UNSIGNED_EMPTY_RELEASE_PROFILE,
        ),
      ).toBe(false);
      for (const method of METHODS)
        bodies.add(expectRefused(middleware, method, r.path));
    }
    expect(bodies.size).toBe(1);
    expect(JSON.parse([...bodies][0])).toEqual({
      code: 'RELEASE.OPERATION.DISABLED',
      message: 'This operation is not available in this release.',
      details: null,
    });
  });

  it('US-61.1: university registration by a known URL answers the server denial, not success', () => {
    const middleware = new FamilyRouteAdmissionMiddleware(
      UNSIGNED_EMPTY_RELEASE_PROFILE,
    );
    expectRefused(middleware, 'POST', '/api/v1/university/exams/registrations');
    expectRefused(
      middleware,
      'GET',
      '/api/v1/university/courses?profileId=PILOT&tenantId=t1',
    );
  });

  it('FR-003: an encoded or alias path is refused', () => {
    const evidenced = new FamilyRouteAdmissionMiddleware(SIGNED_TERTIARY);
    for (const url of [
      '/api/v1/%75niversity/courses',
      '/api/v1/univ%65rsity/courses',
      '/api/v1/t%76et/stats',
      '/api/v1/uni/courses',
      '/api/v1/tertiaryx/courses',
      '/api/v1/t%65rtiary/courses',
      '/api/v1/university.json',
      '/api/v1/',
      '',
    ]) {
      expect(resolveRouteFamily(url)).toBeNull();
      expectRefused(evidenced, 'GET', url);
    }
    expect(isFamilyAdmitted(null, SIGNED_TERTIARY, EVIDENCED_TERTIARY)).toBe(
      false,
    );
    expect(() =>
      assertFamilyRouteAdmitted(null, SIGNED_TERTIARY, EVIDENCED_TERTIARY),
    ).toThrow(DomainException);
  });

  it('FR-003: a signed profile that enables BP-TERTIARY while its state is LATER_TRANCHE is still refused', () => {
    expect(isFamilyAdmitted('BP-TERTIARY', SIGNED_TERTIARY)).toBe(false);
    const middleware = new FamilyRouteAdmissionMiddleware(SIGNED_TERTIARY);
    for (const method of METHODS) {
      expectRefused(middleware, method, '/api/v1/university/faculties');
      expectRefused(middleware, method, '/api/v1/tvet/equipment');
    }
  });

  it('FR-003: an unsigned profile listing BP-TERTIARY enables nothing, even for an EVIDENCED family', () => {
    const unsigned: ActiveReleaseProfile = {
      ...SIGNED_TERTIARY,
      signed: false,
    };
    expect(isFamilyAdmitted('BP-TERTIARY', unsigned, EVIDENCED_TERTIARY)).toBe(
      false,
    );
  });

  it('FR-003: an EVIDENCED family plus an enabling signed profile is admitted', () => {
    expect(
      isFamilyAdmitted('BP-TERTIARY', SIGNED_TERTIARY, EVIDENCED_TERTIARY),
    ).toBe(true);
    const enabledInProfile: CoverageFamilyRow[] = [
      { ...EVIDENCED_TERTIARY[0], state: 'ENABLED_IN_PROFILE' },
    ];
    expect(
      isFamilyAdmitted('BP-TERTIARY', SIGNED_TERTIARY, enabledInProfile),
    ).toBe(true);
    expect(() =>
      assertFamilyRouteAdmitted(
        resolveRouteFamily('/api/v1/tvet/stats'),
        SIGNED_TERTIARY,
        EVIDENCED_TERTIARY,
      ),
    ).not.toThrow();
  });

  it('FR-003: each family-owned module applies the admission middleware to all of its controllers', () => {
    // BM-238: a controller may carry the same check as its first guard instead,
    // so that the release containment answers first. Exactly these two do.
    const guarded = (controller: Ctor): boolean =>
      (
        Reflect.getMetadata(GUARDS_METADATA, controller) as
          unknown[] | undefined
      )?.[0] === FamilyRouteAdmissionGuard;
    expect(controllersOf(TvetModule).filter(guarded)).toEqual([
      TvetAssessorQualificationController,
      TvetPlacementRecordController,
    ]);
    const cases: Array<[unknown, Ctor[]]> = [
      [UniversityModule, controllersOf(UniversityModule)],
      [UniversityExamsModule, controllersOf(UniversityExamsModule)],
      [TvetModule, controllersOf(TvetModule)],
      [MiscModule, [MiscTvetEquipmentController]],
    ];
    for (const [Mod, expected] of cases) {
      const forRoutes = jest.fn();
      const apply = jest.fn(() => ({ forRoutes }));
      const instance = new (Mod as new () => { configure(c: unknown): void })();
      instance.configure({ apply });
      expect(apply).toHaveBeenCalledWith(FamilyRouteAdmissionMiddleware);
      expect(forRoutes.mock.calls[0]).toEqual(
        expected.filter((controller) => !guarded(controller)),
      );
    }
  });
});
