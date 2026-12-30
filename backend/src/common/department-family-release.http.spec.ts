import 'reflect-metadata';
import type { CanActivate, INestApplication, Type } from '@nestjs/common';
import request = require('supertest');
import type * as NestTesting from '@nestjs/testing';
import type * as HttpFilter from './filters/http-exception.filter';
import type * as Supabase from '../auth/supabase.guard';
import type * as Roles from '../auth/roles.guard';
import type * as OnPrem from '../security/security-onprem.controller';
import type * as StudentsProfile from '../students/students-profile.controller';
import type * as Counseling from '../counseling/counseling.module';
import { ReleaseAdmissionGuard } from './guards/release-admission.guard';
import type * as AdmissionGuard from './guards/release-admission.guard';
import type * as NestCore from '@nestjs/core';
import type * as UnregisteredRoute from '../release-catalogue/adr007-unregistered-route.helper';

/**
 * Independent verification of feature 13 FR-003 (BP-BLUEPRINT-0160-001), API
 * table: "calling a family path returns `404` (route absent in the
 * artifact)". The real controller classes are loaded in a release-restricted
 * runtime (NODE_ENV=production) and served over HTTP with the real global
 * HttpExceptionFilter and the api/v1 prefix; the services are mocks and the
 * class guards refuse, so a route that is still registered answers 403.
 *
 * What it pins: with the absent-route handler installed as app-setup.ts
 * installs it (production gap 3), an absent family route answers the
 * registered `404 RELEASE.OPERATION.DISABLED`, byte-for-byte the envelope of a
 * path that never existed (no path echo, no existence oracle), never a 500.
 */

interface Loaded {
  admission: typeof AdmissionGuard;
  core: typeof NestCore;
  testing: typeof NestTesting;
  filter: typeof HttpFilter;
  supabase: typeof Supabase;
  roles: typeof Roles;
  onprem: typeof OnPrem;
  students: typeof StudentsProfile;
  counseling: typeof Counseling;
  unregistered: typeof UnregisteredRoute;
}

function loadUnder(nodeEnv: string): Loaded {
  const previous = process.env.NODE_ENV;
  process.env.NODE_ENV = nodeEnv;
  let loaded: Loaded | undefined;
  try {
    jest.isolateModules(() => {
      loaded = {
        admission: jest.requireActual<typeof AdmissionGuard>(
          './guards/release-admission.guard',
        ),
        core: jest.requireActual<typeof NestCore>('@nestjs/core'),
        testing: jest.requireActual<typeof NestTesting>('@nestjs/testing'),
        filter: jest.requireActual<typeof HttpFilter>(
          './filters/http-exception.filter',
        ),
        supabase: jest.requireActual<typeof Supabase>('../auth/supabase.guard'),
        roles: jest.requireActual<typeof Roles>('../auth/roles.guard'),
        onprem: jest.requireActual<typeof OnPrem>(
          '../security/security-onprem.controller',
        ),
        students: jest.requireActual<typeof StudentsProfile>(
          '../students/students-profile.controller',
        ),
        counseling: jest.requireActual<typeof Counseling>(
          '../counseling/counseling.module',
        ),
        // Same isolated registry as the filter: one DomainException class.
        unregistered: jest.requireActual<typeof UnregisteredRoute>(
          '../release-catalogue/adr007-unregistered-route.helper',
        ),
      };
    });
  } finally {
    process.env.NODE_ENV = previous;
  }
  return loaded!;
}

/** The envelope without the per-request fields (path, ids, time). */
function shape(body: Record<string, unknown>): unknown {
  const error = { ...(body.error as Record<string, unknown>) };
  delete error.correlation_id;
  delete error.request_id;
  error.message = String(error.message).replace(/\/api\/v1\/\S+/, '<path>');
  const meta = { ...(body.meta as Record<string, unknown>) };
  delete meta.timestamp;
  delete meta.path;
  return { ...body, error, meta };
}

describe('Feature 13 FR-003 verification: what an absent family path answers over HTTP', () => {
  let app: INestApplication;
  let loaded: Loaded;
  const refuse: CanActivate = { canActivate: () => false };

  beforeAll(async () => {
    loaded = loadUnder('production');
    const controllers: Type<unknown>[] = [
      loaded.onprem.SecurityOnpremController,
      loaded.students.StudentsProfileController,
      ...loaded.counseling.COUNSELING_CONTROLLERS,
    ];
    const moduleRef = await loaded.testing.Test.createTestingModule({
      controllers,
    })
      .useMocker(() => ({}))
      .overrideGuard(loaded.supabase.SupabaseGuard)
      .useValue(refuse)
      .overrideGuard(loaded.roles.RolesGuard)
      .useValue(refuse)
      .compile();
    app = moduleRef.createNestApplication({ logger: false });
    app.setGlobalPrefix('api/v1');
    app.useGlobalFilters(new loaded.filter.HttpExceptionFilter());
    // As app-setup.ts does: an unregistered route answers the registered refusal.
    loaded.unregistered.answerUnregisteredRoutesAsDisabled(app);
    await app.init();
  });

  afterAll(async () => {
    await app?.close();
  });

  it('loads the shipped ReleaseAdmissionGuard class in isolation, not a stand-in', () => {
    const isolated = loadUnder('production').admission.ReleaseAdmissionGuard;
    expect(isolated.name).toBe(ReleaseAdmissionGuard.name);
    expect(Object.getOwnPropertyNames(isolated.prototype)).toEqual(
      Object.getOwnPropertyNames(ReleaseAdmissionGuard.prototype),
    );
  });

  it('answers the registered 404 RELEASE.OPERATION.DISABLED for a stripped legacy handler and a family module path, with the envelope of a never-existing path, never a 500, while the non-family sibling route stays registered', async () => {
    expect(loaded.counseling.COUNSELING_CONTROLLERS).toEqual([]);
    const previous = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    try {
      const server = app.getHttpServer() as Parameters<typeof request>[0];
      const never = await request(server).get('/api/v1/never-existed/path');
      expect(never.status).toBe(404);
      expect((never.body as { error: { code: string } }).error.code).toBe(
        'RELEASE.OPERATION.DISABLED',
      );
      const absent = [
        ['get', '/api/v1/security/stats'],
        ['get', '/api/v1/security/gate-passes'],
        ['get', '/api/v1/security/incidents'],
        ['get', '/api/v1/students/counseling/sessions'],
        ['post', '/api/v1/students/counseling/sessions'],
        ['get', '/api/v1/counseling/sessions'],
      ] as const;
      const send = (method: 'get' | 'post', path: string) =>
        method === 'get'
          ? request(server).get(path)
          : request(server).post(path).send({});
      for (const [method, path] of absent) {
        const res = await send(method, path);
        expect([path, res.status]).toEqual([path, 404]);
        const body = res.body as Record<string, unknown>;
        // Same envelope as a path that never existed, apart from the path.
        const reference = await send(method, '/api/v1/never-existed/path');
        expect(shape(body)).toEqual(
          shape(reference.body as Record<string, unknown>),
        );
        expect((body as { error: { code: string } }).error.code).toBe(
          'RELEASE.OPERATION.DISABLED',
        );
        // The refusal itself never echoes the requested path (the envelope's
        // meta.path is the standard per-request field of every answer).
        expect(JSON.stringify(body.error)).not.toContain(path);
      }
      // The controller itself is registered: its non-family route reaches
      // the (refusing) class guard instead of the router 404.
      const settings = await request(server).get('/api/v1/security/settings');
      expect(settings.status).toBe(403);
    } finally {
      process.env.NODE_ENV = previous;
    }
  });
});

/**
 * FR-003 second half: "MUST still be denied by the guard if it is compiled
 * in". The family classes are loaded with their routes (unrestricted load, as
 * if the catalogue admitted the family), then served in a release-restricted
 * runtime behind the real global ReleaseAdmissionGuard while the class
 * guards ALLOW: the release guard alone refuses, with a registered response.
 */
describe('Feature 13 FR-003 verification: a compiled-in family route is refused by the release guard over HTTP', () => {
  let app: INestApplication;
  let loaded: Loaded;
  const allow: CanActivate = { canActivate: () => true };

  beforeAll(async () => {
    loaded = loadUnder('test');
    const moduleRef = await loaded.testing.Test.createTestingModule({
      controllers: [
        loaded.onprem.SecurityOnpremController,
        loaded.students.StudentsProfileController,
        ...loaded.counseling.COUNSELING_CONTROLLERS,
      ],
      providers: [
        // Constructed directly: the mocker below must not fill the guard's
        // optional admitter/evidence tokens. Without an admitter the guard
        // gives its blanket production refusal.
        {
          provide: loaded.core.APP_GUARD,
          useValue: new loaded.admission.ReleaseAdmissionGuard(
            new loaded.core.Reflector(),
          ),
        },
      ],
    })
      .useMocker(() => ({}))
      .overrideGuard(loaded.supabase.SupabaseGuard)
      .useValue(allow)
      .overrideGuard(loaded.roles.RolesGuard)
      .useValue(allow)
      .compile();
    app = moduleRef.createNestApplication({ logger: false });
    app.setGlobalPrefix('api/v1');
    app.useGlobalFilters(new loaded.filter.HttpExceptionFilter());
    await app.init();
  });

  afterAll(async () => {
    await app?.close();
  });

  it('answers a registered refusal (503 RELEASE_AUTHORITY_UNAVAILABLE or 404 RELEASE.OPERATION.DISABLED) on every compiled-in family path, never a 500', async () => {
    expect(loaded.counseling.COUNSELING_CONTROLLERS.length).toBeGreaterThan(10);
    const previous = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    try {
      const server = app.getHttpServer() as Parameters<typeof request>[0];
      const paths = [
        '/api/v1/security/stats',
        '/api/v1/security/gate-passes',
        '/api/v1/security/incidents',
        '/api/v1/students/counseling/sessions',
        '/api/v1/counseling/sessions',
      ];
      const answers: string[] = [];
      for (const path of paths) {
        const res = await request(server).get(path);
        answers.push(
          `${path} ${res.status} ${(res.body as { error: { code: string } }).error.code}`,
        );
      }
      expect(
        answers.filter(
          (a) =>
            !/ (503 RELEASE_AUTHORITY_UNAVAILABLE|404 RELEASE\.OPERATION\.DISABLED)$/.test(
              a,
            ),
        ),
      ).toEqual([]);
    } finally {
      process.env.NODE_ENV = previous;
    }
  });
});
