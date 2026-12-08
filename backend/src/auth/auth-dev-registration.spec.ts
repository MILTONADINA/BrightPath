import type { ExecutionContext, INestApplication } from '@nestjs/common';
import request from 'supertest';
// Transform the full AuthModule dependency graph during suite collection, not
// inside the first HTTP test's 5 s budget. Each case still evaluates the real
// module in its own registry so module-time registration is never cached.
import './auth.module';

// INV-SEC-102 (F6 / AUTH-010): POST /auth/dev/assign-role is not registered
// unless AUTH_DEV_ROLE_ROUTE_ENABLED=true AND the runtime is development/test
// and not release-restricted. Decided at module construction, so each case
// loads the real AuthModule in an isolated registry and mounts the controller
// list that module really declares.

const ENV_NAMES = [
  'NODE_ENV',
  'AUTH_DEV_ROLE_ROUTE_ENABLED',
  'VERCEL',
  'VERCEL_ENV',
  'SWAGGER_EXPORT',
  'BFF_WEB_SESSION_ENABLED',
];

describe('dev assign-role route registration (INV-SEC-102)', () => {
  const saved = process.env;
  const guardCalls = jest.fn();
  let app: INestApplication | undefined;
  const prisma = {
    $queryRaw: jest.fn(),
    $executeRaw: jest.fn(),
  };

  beforeEach(() => {
    guardCalls.mockClear();
    prisma.$queryRaw.mockReset().mockResolvedValue([]);
    prisma.$executeRaw.mockReset().mockResolvedValue(1);
  });

  afterEach(async () => {
    process.env = saved;
    await app?.close();
    app = undefined;
  });

  async function mountRealAuthModuleRoutes(
    env: Record<string, string | undefined>,
  ): Promise<INestApplication> {
    const next: Record<string, string | undefined> = { ...saved };
    for (const name of ENV_NAMES) delete next[name];
    process.env = { ...next, ...env } as NodeJS.ProcessEnv;
    // Nest compares exception classes by identity, so the module, the app and
    // the principal double must all come from the one isolated registry.
    let build!: () => Promise<INestApplication>;
    jest.isolateModules(() => {
      const common = require('@nestjs/common');
      const { Test } = require('@nestjs/testing');
      const { AuthModule } = require('./auth.module');
      const { AuthDevController } = require('./auth-dev.controller');
      const { PrismaService } = require('../prisma/prisma.service');
      const { SupabaseGuard } = require('./supabase.guard');
      const declared = Reflect.getMetadata('controllers', AuthModule);

      /** Stands in for the provider JWT check: the caller is x-test-user. */
      class HeaderPrincipalGuard {
        canActivate(context: ExecutionContext): boolean {
          guardCalls();
          const req = context.switchToHttp().getRequest();
          const sub = req.headers['x-test-user'];
          if (typeof sub !== 'string') throw new common.UnauthorizedException();
          req.user = { sub, tenant_id: 'tenant-1' };
          return true;
        }
      }

      build = async () => {
        const moduleRef = await Test.createTestingModule({
          controllers: declared.filter((c: unknown) => c === AuthDevController),
          providers: [{ provide: PrismaService, useValue: prisma }],
        })
          .overrideGuard(SupabaseGuard)
          .useClass(HeaderPrincipalGuard)
          .compile();
        const created: INestApplication = moduleRef.createNestApplication();
        created.setGlobalPrefix('api/v1');
        created.useGlobalPipes(
          new common.ValidationPipe({
            whitelist: true,
            forbidNonWhitelisted: true,
          }),
        );
        await created.init();
        return created;
      };
    });
    app = await build();
    return app;
  }

  const assign = (a: INestApplication, role: string, user = 'user-1') =>
    request(a.getHttpServer())
      .post('/api/v1/auth/dev/assign-role')
      .set('x-test-user', user)
      .send({ role });

  it.each([
    ['flag unset, NODE_ENV=development', { NODE_ENV: 'development' }],
    ['flag unset, NODE_ENV=test', { NODE_ENV: 'test' }],
    ['flag unset, NODE_ENV unset', {}],
    [
      'flag false, NODE_ENV=development',
      { NODE_ENV: 'development', AUTH_DEV_ROLE_ROUTE_ENABLED: 'false' },
    ],
    [
      'flag "1", NODE_ENV=development (only the literal true opts in)',
      { NODE_ENV: 'development', AUTH_DEV_ROLE_ROUTE_ENABLED: '1' },
    ],
  ])('%s: the route answers 404 and writes nothing', async (_n, env) => {
    const a = await mountRealAuthModuleRoutes(env);
    const res = await assign(a, 'owner');
    expect(res.status).toBe(404);
    expect(res.body.message).toBe('Cannot POST /api/v1/auth/dev/assign-role');
    expect(guardCalls).not.toHaveBeenCalled();
    expect(prisma.$executeRaw).not.toHaveBeenCalled();
  });

  it.each([
    ['NODE_ENV=production', { NODE_ENV: 'production' }],
    ['NODE_ENV unset', {}],
    ['NODE_ENV=staging', { NODE_ENV: 'staging' }],
    ['Vercel runtime', { NODE_ENV: 'development', VERCEL: '1' }],
    ['Vercel environment', { NODE_ENV: 'test', VERCEL_ENV: 'preview' }],
  ])(
    'flag set but %s (release-restricted): the route is absent (404)',
    async (_n, env) => {
      const a = await mountRealAuthModuleRoutes({
        ...env,
        AUTH_DEV_ROLE_ROUTE_ENABLED: 'true',
      });
      const res = await assign(a, 'owner');
      expect(res.status).toBe(404);
      expect(res.body.message).toBe('Cannot POST /api/v1/auth/dev/assign-role');
      expect(guardCalls).not.toHaveBeenCalled();
      expect(prisma.$executeRaw).not.toHaveBeenCalled();
    },
  );

  describe('flag true in development', () => {
    const env = {
      NODE_ENV: 'development',
      AUTH_DEV_ROLE_ROUTE_ENABLED: 'true',
    };

    it('still requires an authenticated caller', async () => {
      const a = await mountRealAuthModuleRoutes(env);
      const res = await request(a.getHttpServer())
        .post('/api/v1/auth/dev/assign-role')
        .send({ role: 'owner' });
      expect(res.status).toBe(401);
      expect(prisma.$executeRaw).not.toHaveBeenCalled();
    });

    it.each(['platform_admin', 'PLATFORM_ADMIN', 'super_admin', 'vendor'])(
      'refuses to assign %s and writes nothing',
      async (role) => {
        const a = await mountRealAuthModuleRoutes(env);
        const res = await assign(a, role);
        expect(res.status).toBe(400);
        expect(prisma.$executeRaw).not.toHaveBeenCalled();
      },
    );

    it('an authenticated caller can self-assign an ordinary role', async () => {
      const a = await mountRealAuthModuleRoutes(env);
      const res = await assign(a, 'teacher');
      expect(res.status).toBe(201);
      expect(prisma.$executeRaw).toHaveBeenCalled();
    });
  });
});
