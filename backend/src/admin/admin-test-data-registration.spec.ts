import type { ExecutionContext, INestApplication } from '@nestjs/common';
import request from 'supertest';

// INV-SEC-103 (SEC-017): DELETE /admin/test-data/cleanup hard-deletes grades,
// attendance and invoices, so the route must not exist unless
// ADMIN_TEST_DATA_CLEANUP_ENABLED=true AND the runtime is development/test and
// not release-restricted. Decided at module construction, so each case loads
// the real AdminModule in an isolated registry and mounts the controllers that
// module really declares for that route.

const ENV_NAMES = [
  'NODE_ENV',
  'ADMIN_TEST_DATA_CLEANUP_ENABLED',
  'VERCEL',
  'VERCEL_ENV',
  'SWAGGER_EXPORT',
];

type Row = { id: string; tenant_id: string };

const cleanupSuccessResponse = {
  description: 'Test data cleaned up',
  content: {
    'application/json': {
      schema: {
        type: 'object',
        required: ['success', 'message'],
        properties: {
          success: { type: 'boolean', enum: [true] },
          message: { type: 'string', example: 'Test data cleaned up' },
        },
      },
    },
  },
};

// Warm Jest's cold module/transform work before the bounded HTTP cases. Each
// case still reloads the real module in a fresh registry after setting its
// own environment; no controller or registration decision is reused here.
jest.isolateModules(() => {
  require('@nestjs/testing');
  require('./admin.module');
  require('../openapi-response-envelope');
});

describe('test-data cleanup route registration (INV-SEC-103)', () => {
  // Keep the HTTP fixture bound unchanged, independent of cold transforms.
  jest.setTimeout(60000);
  const saved = process.env;
  let app: INestApplication | undefined;
  let tables: Record<'grades' | 'attendance_entries' | 'invoices', Row[]>;
  let prisma: Record<string, unknown>;
  let document: import('@nestjs/swagger').OpenAPIObject;

  beforeEach(() => {
    const seed = (prefix: string): Row[] => [
      { id: `${prefix}-a`, tenant_id: 'tenant-A' },
      { id: `${prefix}-b`, tenant_id: 'tenant-B' },
    ];
    tables = {
      grades: seed('g'),
      attendance_entries: seed('att'),
      invoices: seed('inv'),
    };
    const table = (name: keyof typeof tables) => ({
      deleteMany: jest.fn(
        async ({ where }: { where?: { tenant_id?: string } }) => {
          const before = tables[name].length;
          tables[name] = tables[name].filter(
            (r) =>
              where?.tenant_id !== undefined && r.tenant_id !== where.tenant_id,
          );
          return { count: before - tables[name].length };
        },
      ),
    });
    prisma = {
      grades: table('grades'),
      attendance_entries: table('attendance_entries'),
      invoices: table('invoices'),
      grade_revisions: { count: jest.fn().mockResolvedValue(0) },
      audit_logs: { findMany: jest.fn().mockResolvedValue([]) },
      $transaction: jest.fn(async (ops: Promise<unknown>[]) =>
        Promise.all(ops),
      ),
    };
  });

  afterEach(async () => {
    process.env = saved;
    await app?.close();
    app = undefined;
  });

  async function mountRealAdminModuleRoute(
    env: Record<string, string | undefined>,
  ): Promise<INestApplication> {
    const next: Record<string, string | undefined> = { ...saved };
    for (const name of ENV_NAMES) delete next[name];
    process.env = { ...next, ...env } as NodeJS.ProcessEnv;
    let build!: () => Promise<INestApplication>;
    jest.isolateModules(() => {
      const common = require('@nestjs/common');
      const { Test } = require('@nestjs/testing');
      const { AdminModule } = require('./admin.module');
      const { PrismaService } = require('../prisma/prisma.service');
      const { SupabaseGuard } = require('../auth/supabase.guard');
      const { RolesGuard } = require('../auth/roles.guard');
      const declared: Array<new (...a: never[]) => object> =
        Reflect.getMetadata('controllers', AdminModule);
      const owners = declared.filter((c) =>
        Object.getOwnPropertyNames(c.prototype).some(
          (m) =>
            Reflect.getMetadata(
              'path',
              (c.prototype as Record<string, never>)[m],
            ) === 'test-data/cleanup',
        ),
      );

      /** Stands in for the provider JWT check: x-test-user, x-test-tenant. */
      class HeaderPrincipalGuard {
        canActivate(context: ExecutionContext): boolean {
          const req = context.switchToHttp().getRequest();
          const sub = req.headers['x-test-user'];
          if (typeof sub !== 'string') throw new common.UnauthorizedException();
          req.user = {
            sub,
            userId: sub,
            tenant_id: req.headers['x-test-tenant'],
          };
          return true;
        }
      }
      class AllowRolesGuard {
        canActivate(): boolean {
          return true;
        }
      }

      build = async () => {
        const moduleRef = await Test.createTestingModule({
          controllers: owners,
          providers: [{ provide: PrismaService, useValue: prisma }],
        })
          .overrideGuard(SupabaseGuard)
          .useClass(HeaderPrincipalGuard)
          .overrideGuard(RolesGuard)
          .useClass(AllowRolesGuard)
          .compile();
        const created: INestApplication = moduleRef.createNestApplication();
        created.setGlobalPrefix('api/v1');
        await created.init();
        const {
          createBrightPathOpenApiDocument,
        } = require('../openapi-response-envelope');
        document = createBrightPathOpenApiDocument(created, {
          info: { title: 'SEC-017 contract', version: '1' },
        });
        return created;
      };
    });
    app = await build();
    return app;
  }

  const purge = (a: INestApplication, tenant = 'tenant-A') =>
    request(a.getHttpServer())
      .delete('/api/v1/admin/test-data/cleanup')
      .set('x-test-user', 'user-1')
      .set('x-test-tenant', tenant);

  const untouched = () =>
    expect(tables).toEqual({
      grades: [
        { id: 'g-a', tenant_id: 'tenant-A' },
        { id: 'g-b', tenant_id: 'tenant-B' },
      ],
      attendance_entries: [
        { id: 'att-a', tenant_id: 'tenant-A' },
        { id: 'att-b', tenant_id: 'tenant-B' },
      ],
      invoices: [
        { id: 'inv-a', tenant_id: 'tenant-A' },
        { id: 'inv-b', tenant_id: 'tenant-B' },
      ],
    });

  it.each([
    { NODE_ENV: 'development' },
    { NODE_ENV: 'test', SWAGGER_EXPORT: 'true' },
    { NODE_ENV: 'production', ADMIN_TEST_DATA_CLEANUP_ENABLED: 'true' },
  ])(
    'retains the deprecated contract without registering the route: %j',
    async (env) => {
      const a = await mountRealAdminModuleRoute(env);
      const operation =
        document.paths['/api/v1/admin/test-data/cleanup']?.delete;
      expect(operation).toBeDefined();
      expect(operation?.deprecated).toBe(true);
      expect(operation?.operationId).toBe('AdminController_cleanupTestData');
      expect(operation?.security).toEqual([{ 'supabase-jwt': [] }]);
      expect(operation?.responses['200']).toEqual(cleanupSuccessResponse);
      expect(operation?.responses).toEqual(
        expect.objectContaining({
          '200': expect.any(Object),
          '401': expect.any(Object),
          '403': expect.any(Object),
          '404': expect.any(Object),
          '503': expect.any(Object),
        }),
      );
      expect((await purge(a)).status).toBe(404);
      untouched();
    },
  );

  it.each([
    ['flag unset, NODE_ENV=development', { NODE_ENV: 'development' }],
    ['flag unset, NODE_ENV=test', { NODE_ENV: 'test' }],
    ['flag unset, NODE_ENV unset', {}],
    [
      'flag false, NODE_ENV=development',
      { NODE_ENV: 'development', ADMIN_TEST_DATA_CLEANUP_ENABLED: 'false' },
    ],
    [
      'flag "1", NODE_ENV=test (only the literal true opts in)',
      { NODE_ENV: 'test', ADMIN_TEST_DATA_CLEANUP_ENABLED: '1' },
    ],
    [
      'flag unset, OpenAPI export (the export does not register it)',
      { NODE_ENV: 'development', SWAGGER_EXPORT: 'true' },
    ],
  ])('%s: the route answers 404 and deletes nothing', async (_n, env) => {
    const a = await mountRealAdminModuleRoute(env);
    const res = await purge(a);
    expect(res.status).toBe(404);
    untouched();
  });

  it.each([
    ['NODE_ENV=production', { NODE_ENV: 'production' }],
    ['NODE_ENV unset', {}],
    ['NODE_ENV=staging', { NODE_ENV: 'staging' }],
    ['Vercel runtime', { NODE_ENV: 'development', VERCEL: '1' }],
    ['Vercel environment', { NODE_ENV: 'test', VERCEL_ENV: 'preview' }],
  ])(
    'flag set but %s (release-restricted or unflagged): the route is absent (404)',
    async (_n, env) => {
      const a = await mountRealAdminModuleRoute({
        ...env,
        ADMIN_TEST_DATA_CLEANUP_ENABLED: 'true',
      });
      const res = await purge(a);
      expect(res.status).toBe(404);
      untouched();
    },
  );

  describe('flag true in development', () => {
    const env = {
      NODE_ENV: 'development',
      ADMIN_TEST_DATA_CLEANUP_ENABLED: 'true',
    };

    it('still requires an authenticated caller', async () => {
      const a = await mountRealAdminModuleRoute(env);
      const res = await request(a.getHttpServer()).delete(
        '/api/v1/admin/test-data/cleanup',
      );
      expect(res.status).toBe(401);
      untouched();
    });

    it('refuses a caller whose token carries no tenant', async () => {
      const a = await mountRealAdminModuleRoute(env);
      const res = await request(a.getHttpServer())
        .delete('/api/v1/admin/test-data/cleanup')
        .set('x-test-user', 'user-1');
      expect(res.status).toBe(403);
      untouched();
    });

    it('a tenant A caller deletes only tenant A rows; tenant B rows survive', async () => {
      const a = await mountRealAdminModuleRoute(env);
      const res = await purge(a, 'tenant-A');
      expect(res.status).toBe(200);
      expect(res.body).toEqual({
        success: true,
        message: 'Test data cleaned up',
      });
      expect(
        document.paths['/api/v1/admin/test-data/cleanup']?.delete?.responses[
          '200'
        ],
      ).toEqual(cleanupSuccessResponse);
      expect(tables.grades).toEqual([{ id: 'g-b', tenant_id: 'tenant-B' }]);
      expect(tables.attendance_entries).toEqual([
        { id: 'att-b', tenant_id: 'tenant-B' },
      ]);
      expect(tables.invoices).toEqual([{ id: 'inv-b', tenant_id: 'tenant-B' }]);
    });

    it('a tenant-A caller cannot aim the purge at tenant B through the request', async () => {
      const a = await mountRealAdminModuleRoute(env);
      const res = await purge(a, 'tenant-A')
        .query({ tenant_id: 'tenant-B', tenantId: 'tenant-B' })
        .send({ tenant_id: 'tenant-B' });
      expect(res.status).toBe(200);
      expect(tables.grades.map((r) => r.tenant_id)).toEqual(['tenant-B']);
      expect(tables.invoices.map((r) => r.tenant_id)).toEqual(['tenant-B']);
    });

    it('requires the admin role on the handler (RolesGuard metadata)', async () => {
      const a = await mountRealAdminModuleRoute(env);
      expect(a).toBeDefined();
      const operation =
        document.paths['/api/v1/admin/test-data/cleanup']?.delete;
      expect(operation?.deprecated).toBe(true);
      expect(operation?.operationId).toBe('AdminController_cleanupTestData');
      const { ROLES_KEY } = await import('../auth/roles.decorator');
      const { AdminTestDataController } =
        await import('./admin-test-data.controller');
      expect(
        Reflect.getMetadata(
          ROLES_KEY,
          AdminTestDataController.prototype.cleanupTestData,
        ),
      ).toEqual(['admin']);
    });
  });
});
