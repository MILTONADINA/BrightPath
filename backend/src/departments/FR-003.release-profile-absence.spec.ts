import 'reflect-metadata';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { DepartmentsController } from './departments.controller';
import { DepartmentsService } from './departments.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { DepartmentCapabilityGuard } from './department-capability.guard';
import { DEPARTMENT_RUNTIME_ENVIRONMENT } from './department-release-profile.guard';
import { ErrorCode } from '../common/errors/error-codes';

/**
 * Feature 13 FR-003 (LB-06-F15, O-13-1, O-53-4): a department operation absent
 * from the active release profile is absent from the router, and a handler
 * that is compiled in anyway is still denied before any other check.
 */

const ROUTES: Array<['get' | 'post' | 'patch' | 'delete', string]> = [
  ['get', '/departments'],
  ['get', '/departments/11111111-1111-4111-8111-111111111111'],
  ['get', '/departments/11111111-1111-4111-8111-111111111111/stats'],
  ['post', '/departments'],
  ['post', '/departments/bulk'],
  ['patch', '/departments/11111111-1111-4111-8111-111111111111'],
  ['delete', '/departments/11111111-1111-4111-8111-111111111111'],
];

function controllersRegisteredUnder(nodeEnv: string): unknown[] {
  const previous = process.env.NODE_ENV;
  process.env.NODE_ENV = nodeEnv;
  try {
    let controllers: unknown[] = [];
    jest.isolateModules(() => {
      controllers = require('./departments.module').DEPARTMENTS_CONTROLLERS;
    });
    return controllers;
  } finally {
    process.env.NODE_ENV = previous;
  }
}

/**
 * The real `DepartmentsModule`, loaded under `nodeEnv` in its own module
 * registry together with the Nest testing and Swagger packages (one registry,
 * so every Nest class token matches), compiled with its Prisma provider
 * stubbed (no database), then scanned into the OpenAPI document as `main.ts`
 * does: global `api/v1` prefix, `SwaggerModule.createDocument`. Returns the
 * document's path keys.
 */
async function openApiPathsUnder(nodeEnv: string): Promise<string[]> {
  const previous = process.env.NODE_ENV;
  process.env.NODE_ENV = nodeEnv;
  let runtime:
    | {
        testing: typeof import('@nestjs/testing');
        swagger: typeof import('@nestjs/swagger');
        departments: typeof import('./departments.module');
        prisma: typeof import('../prisma/prisma.service');
      }
    | undefined;
  try {
    jest.isolateModules(() => {
      runtime = {
        testing: jest.requireActual('@nestjs/testing'),
        swagger: jest.requireActual('@nestjs/swagger'),
        departments: jest.requireActual('./departments.module'),
        prisma: jest.requireActual('../prisma/prisma.service'),
      };
    });
  } finally {
    process.env.NODE_ENV = previous;
  }
  const { testing, swagger, departments, prisma } = runtime!;
  const moduleRef = await testing.Test.createTestingModule({
    imports: [departments.DepartmentsModule],
  })
    .overrideProvider(prisma.PrismaService)
    .useValue({})
    .compile();
  const app = moduleRef.createNestApplication();
  app.setGlobalPrefix('api/v1');
  try {
    const document = swagger.SwaggerModule.createDocument(
      app,
      new swagger.DocumentBuilder().setTitle('release-restricted').build(),
    );
    return Object.keys(document.paths);
  } finally {
    await app.close();
  }
}

async function appWith(
  controllers: unknown[],
  environment: Record<string, string>,
  service: Record<string, jest.Mock>,
  reached: jest.Mock,
): Promise<INestApplication> {
  const moduleRef = await Test.createTestingModule({
    controllers: controllers as never[],
    providers: [
      { provide: DepartmentsService, useValue: service },
      { provide: DEPARTMENT_RUNTIME_ENVIRONMENT, useValue: environment },
    ],
  })
    .overrideGuard(SupabaseGuard)
    .useValue({ canActivate: () => reached('auth') })
    .overrideGuard(DepartmentCapabilityGuard)
    .useValue({ canActivate: () => reached('capability') })
    .compile();
  const app = moduleRef.createNestApplication();
  await app.init();
  return app;
}

describe('FR-003 department operations absent from the release profile', () => {
  const service = {
    create: jest.fn(),
    createBulk: jest.fn(),
    findAll: jest.fn(),
    findOne: jest.fn(),
    update: jest.fn(),
    remove: jest.fn(),
    getStats: jest.fn(),
  };
  let app: INestApplication | undefined;

  afterEach(async () => {
    await app?.close();
    app = undefined;
    jest.clearAllMocks();
  });

  it('NOT_PROVEN: BP-BLUEPRINT-0160-001 FR-003 navigation absence is not asserted in this backend test, OpenAPI absence is shown only for a document built from DepartmentsModule alone while the committed backend/openapi.json still lists the four /api/v1/departments paths, and no department-family operation other than /departments CRUD is covered: an operation absent from the release profile is absent from the router and the OpenAPI document of a release-restricted runtime, and a compiled-in handler is still denied by the guard', async () => {
    // Router: the restricted registry registers no controller, so every
    // /departments route is a plain 404 that reaches no guard or service.
    const controllers = controllersRegisteredUnder('production');
    expect(controllers).toEqual([]);
    const reached = jest.fn((stage: string) => Boolean(stage));
    app = await appWith(
      controllers,
      { NODE_ENV: 'production' },
      service,
      reached,
    );
    for (const [method, path] of ROUTES) {
      await request(app.getHttpServer())[method](path).expect(404);
    }
    await app.close();
    app = undefined;

    // OpenAPI: the document built from the restricted runtime module has no
    // /api/v1/departments path, while the test runtime documents it.
    const restricted = await openApiPathsUnder('production');
    expect(
      restricted.filter((p) => p.startsWith('/api/v1/departments')),
    ).toEqual([]);
    const testRuntime = await openApiPathsUnder('test');
    expect(testRuntime).toEqual(
      expect.arrayContaining([
        '/api/v1/departments',
        '/api/v1/departments/{id}',
        '/api/v1/departments/{id}/stats',
      ]),
    );

    // Guard: compiled in anyway, every handler answers the one registered
    // 404 RELEASE.OPERATION.DISABLED before auth, capability or service.
    app = await appWith(
      [DepartmentsController],
      { NODE_ENV: 'production' },
      service,
      reached,
    );
    const bodies = new Set<string>();
    for (const [method, path] of ROUTES) {
      const res = await request(app.getHttpServer())[method](path).expect(404);
      expect(res.body.code).toBe(ErrorCode.RELEASE_OPERATION_DISABLED);
      bodies.add(res.text);
    }
    expect(bodies.size).toBe(1);
    expect(reached).not.toHaveBeenCalled();
    for (const fn of Object.values(service)) expect(fn).not.toHaveBeenCalled();
  });

  it('FR-003: a release-restricted runtime registers no /departments route (router 404)', async () => {
    const controllers = controllersRegisteredUnder('production');
    expect(controllers).toEqual([]);
    const reached = jest.fn((stage: string) => Boolean(stage));
    app = await appWith(
      controllers,
      { NODE_ENV: 'production' },
      service,
      reached,
    );
    for (const [method, path] of ROUTES) {
      await request(app.getHttpServer())[method](path).expect(404);
    }
    expect(reached).not.toHaveBeenCalled();
    for (const fn of Object.values(service)) expect(fn).not.toHaveBeenCalled();
  });

  it('FR-003: a compiled-in handler answers a byte-identical 404 RELEASE.OPERATION.DISABLED before auth, capability or any domain read', async () => {
    const reached = jest.fn((stage: string) => Boolean(stage));
    app = await appWith(
      [DepartmentsController],
      { NODE_ENV: 'production' },
      service,
      reached,
    );
    const bodies = new Set<string>();
    for (const [method, path] of ROUTES) {
      const res = await request(app.getHttpServer())
        [method](path)
        .send({
          name: 'Health',
          school_id: '22222222-2222-4222-8222-222222222222',
        })
        .expect(404);
      expect(res.body.code).toBe(ErrorCode.RELEASE_OPERATION_DISABLED);
      bodies.add(res.text);
    }
    expect(bodies.size).toBe(1);
    expect(reached).not.toHaveBeenCalled();
    for (const fn of Object.values(service)) expect(fn).not.toHaveBeenCalled();
  });

  it('FR-003: development and test runtimes keep the routes behind auth and the capability guard', async () => {
    // Isolated registries load their own class, so compare by name.
    for (const nodeEnv of ['test', 'development']) {
      const controllers = controllersRegisteredUnder(nodeEnv) as Array<{
        name: string;
      }>;
      expect(controllers.map((c) => c.name)).toEqual(['DepartmentsController']);
    }
    const reached = jest.fn((stage: string) => Boolean(stage));
    app = await appWith(
      [DepartmentsController],
      { NODE_ENV: 'test' },
      service,
      reached,
    );
    // The release check passes; auth and capability run in order. Without an
    // established leaf scope the handler still fails closed (403).
    await request(app.getHttpServer()).get('/departments').expect(403);
    expect(reached.mock.calls.map(([stage]) => stage)).toEqual([
      'auth',
      'capability',
    ]);
    expect(service.findAll).not.toHaveBeenCalled();
  });
});
