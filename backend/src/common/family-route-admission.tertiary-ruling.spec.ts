import {
  Module,
  type INestApplication,
  type MiddlewareConsumer,
  type NestModule,
} from '@nestjs/common';
import { PassportModule, PassportStrategy } from '@nestjs/passport';
import { Test } from '@nestjs/testing';
import { ExtractJwt, Strategy } from 'passport-jwt';
import request from 'supertest';
import { RolesGuard } from '../auth/roles.guard';
import { MiscTvetEquipmentController } from '../misc/misc-tvet-equipment.controller';
import { MiscTvetEquipmentService } from '../misc/misc-tvet-equipment.service';
import { TertiaryCourseDraftController } from '../university/tertiary-course-draft.controller';
import { UniversityCourseDraftService } from '../university/university-course-draft.service';
import { UniversityController } from '../university/university.controller';
import { UniversityService } from '../university/university.service';
import {
  ACTIVE_RELEASE_PROFILE_PROVIDER,
  UNSIGNED_EMPTY_RELEASE_PROFILE,
  type ActiveReleaseProfile,
} from './active-release-profile';
import { DomainException } from './errors/domain.exception';
import { HttpExceptionFilter } from './filters/http-exception.filter';
import {
  FAMILY_ROUTE_SEGMENTS,
  isFamilyAdmitted,
} from './family-route-admission.helper';
import { FamilyRouteAdmissionMiddleware } from './family-route-admission.middleware';
import { FULL_PLATFORM_REGISTER_FAMILIES } from './full-platform-coverage-register';

/*
 * Feature 61 FR-009 (PROVISIONAL, supervisor ruling 2026-12-23, BM-036): the
 * tertiary family is admitted at its route check only in a runtime that is not
 * release-restricted. The middleware, the register, the profile provider and the
 * session guard are the real ones: an admitted request with no credentials is
 * answered 401 by the route's own guard.
 */
class NoCredentialStrategy extends PassportStrategy(Strategy, 'jwt') {
  constructor() {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      secretOrKey: 'test-only-key-never-presented',
    });
  }

  validate(): never {
    throw new Error('no request in this spec carries a token');
  }
}

const CONTROLLERS = [
  UniversityController,
  TertiaryCourseDraftController,
  MiscTvetEquipmentController,
];

@Module({
  imports: [PassportModule],
  controllers: CONTROLLERS,
  providers: [
    ACTIVE_RELEASE_PROFILE_PROVIDER,
    FamilyRouteAdmissionMiddleware,
    NoCredentialStrategy,
    { provide: UniversityService, useValue: {} },
    { provide: UniversityCourseDraftService, useValue: {} },
    { provide: MiscTvetEquipmentService, useValue: {} },
  ],
})
class ProbeModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(FamilyRouteAdmissionMiddleware).forRoutes(...CONTROLLERS);
  }
}

const ROUTES = [
  ['get', '/api/v1/university/vc/stats'],
  ['post', '/api/v1/tertiary/course-drafts/versions'],
  ['get', '/api/v1/tvet/equipment'],
] as const;

type Runtime = Partial<Record<'NODE_ENV' | 'VERCEL' | 'VERCEL_ENV', string>>;
const KEYS = ['NODE_ENV', 'VERCEL', 'VERCEL_ENV'] as const;

let app: INestApplication;
let original: Runtime;

function mark(runtime: Runtime): void {
  for (const key of KEYS) {
    if (runtime[key] === undefined) delete process.env[key];
    else process.env[key] = runtime[key];
  }
}

beforeAll(async () => {
  original = Object.fromEntries(KEYS.map((key) => [key, process.env[key]]));
  const moduleRef = await Test.createTestingModule({ imports: [ProbeModule] })
    .overrideGuard(RolesGuard)
    .useValue({ canActivate: () => true })
    .compile();
  app = moduleRef.createNestApplication();
  app.setGlobalPrefix('api/v1');
  app.useGlobalFilters(new HttpExceptionFilter());
  await app.init();
});

afterEach(() => mark(original));
afterAll(() => app.close());

async function answers(): Promise<Array<[number, string]>> {
  const out: Array<[number, string]> = [];
  for (const [method, path] of ROUTES) {
    const response = await request(app.getHttpServer())[method](path);
    out.push([response.status, String(response.body.error?.code)]);
  }
  return out;
}

function expectAllDisabled(found: Array<[number, string]>): void {
  expect(found).toEqual(ROUTES.map(() => [404, 'RELEASE.OPERATION.DISABLED']));
}

describe('FR-009 tertiary routes by runtime', () => {
  it.each(['development', 'test'])(
    'FR-009 (1) NODE_ENV=%s: each tertiary route reaches its own guard',
    async (nodeEnv) => {
      mark({ NODE_ENV: nodeEnv });

      const found = await answers();

      expect(found.map(([status]) => status)).toEqual([401, 401, 401]);
      expect(found.map(([, code]) => code)).not.toContain(
        'RELEASE.OPERATION.DISABLED',
      );
    },
  );

  it('FR-009 (2) a release-restricted runtime refuses', async () => {
    mark({ NODE_ENV: 'production' });

    expectAllDisabled(await answers());
  });

  it('FR-009 (3, 7) a missing marker refuses', async () => {
    mark({});

    expectAllDisabled(await answers());
  });

  it.each(['staging', 'Development', 'TEST', 'dev', ''])(
    'FR-009 (4, 7) an unknown marker value %j refuses',
    async (nodeEnv) => {
      mark({ NODE_ENV: nodeEnv });

      expectAllDisabled(await answers());
    },
  );

  it.each<Runtime>([
    { NODE_ENV: 'development', VERCEL: '1' },
    { NODE_ENV: 'test', VERCEL_ENV: 'production' },
    { NODE_ENV: 'development', VERCEL_ENV: 'preview' },
    { NODE_ENV: 'production', VERCEL: '1', VERCEL_ENV: 'production' },
  ])('FR-009 (5) a production build %j refuses', async (runtime) => {
    mark(runtime);

    expectAllDisabled(await answers());
  });
});

describe('FR-009 (6) only the tertiary family changes', () => {
  const families = FULL_PLATFORM_REGISTER_FAMILIES.map((row) => row.familyId);
  const signedForAll: ActiveReleaseProfile = {
    profileId: 'TEST_FIXTURE',
    signed: true,
    rows: families.map((familyId) => ({ familyId })),
    admittedLevels: [],
  };

  it('FR-009 (6) the admissions that differ outside a restricted runtime are BP-TERTIARY alone', () => {
    const changed = [UNSIGNED_EMPTY_RELEASE_PROFILE, signedForAll].flatMap(
      (profile) =>
        families.filter(
          (id) =>
            isFamilyAdmitted(id, profile, undefined, false) !==
            isFamilyAdmitted(id, profile, undefined, true),
        ),
    );

    expect([...new Set(changed)]).toEqual(['BP-TERTIARY']);
    expect([...new Set(Object.values(FAMILY_ROUTE_SEGMENTS))]).toEqual([
      'BP-TERTIARY',
    ]);
    expect(isFamilyAdmitted(null, signedForAll, undefined, false)).toBe(false);
  });

  it('FR-009 (6) every other LATER_TRANCHE family stays refused outside a restricted runtime', () => {
    const others = FULL_PLATFORM_REGISTER_FAMILIES.filter(
      (row) => row.state === 'LATER_TRANCHE' && row.familyId !== 'BP-TERTIARY',
    ).map((row) => row.familyId);

    expect(others.length).toBeGreaterThan(10);
    expect(
      others.filter((id) =>
        isFamilyAdmitted(id, signedForAll, undefined, false),
      ),
    ).toEqual([]);
  });

  it('FR-009 (6) a path outside the three tertiary namespaces stays refused by the middleware', () => {
    mark({ NODE_ENV: 'development' });
    const middleware = new FamilyRouteAdmissionMiddleware(signedForAll);
    const next = jest.fn();

    for (const url of [
      '/api/v1/finance/invoices',
      '/api/v1/security/incidents',
      '/api/v1/t%76et/equipment',
    ]) {
      expect(() =>
        middleware.use({ originalUrl: url, url } as never, {} as never, next),
      ).toThrow(DomainException);
    }
    expect(next).not.toHaveBeenCalled();
  });

  it('FR-009 (6) a DISABLED_RUNTIME tertiary family is lifted in no runtime', () => {
    const disabled = FULL_PLATFORM_REGISTER_FAMILIES.map((row) =>
      row.familyId === 'BP-TERTIARY'
        ? { ...row, state: 'DISABLED_RUNTIME' as const }
        : row,
    );

    expect(isFamilyAdmitted('BP-TERTIARY', signedForAll, disabled, false)).toBe(
      false,
    );
  });
});

describe('FR-009 (8) only the literal false opens the tertiary family', () => {
  const open = (releaseRestricted?: unknown) =>
    isFamilyAdmitted(
      'BP-TERTIARY',
      UNSIGNED_EMPTY_RELEASE_PROFILE,
      undefined,
      releaseRestricted,
    );

  it('FR-009 (8a) true, a release-restricted runtime, never opens it', () => {
    expect(open(false)).toBe(true);
    expect(open(true)).toBe(false);
  });

  it('FR-009 (8b) undefined, a caller that says nothing, never opens it', () => {
    expect(open(undefined)).toBe(false);
    expect(
      isFamilyAdmitted('BP-TERTIARY', UNSIGNED_EMPTY_RELEASE_PROFILE),
    ).toBe(false);
  });

  it.each<unknown>([null, 0, '', 'false', Number.NaN, {}])(
    'FR-009 (8c) the non-boolean %j never opens it',
    (value) => {
      expect(open(value)).toBe(false);
    },
  );
});
