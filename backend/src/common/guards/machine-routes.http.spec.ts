import 'reflect-metadata';
import { ConfigModule } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import {
  GUARDS_METADATA,
  PATH_METADATA,
  METHOD_METADATA,
} from '@nestjs/common/constants';
import { RequestMethod } from '@nestjs/common';
import request from 'supertest';
import { PrismaService } from '../../prisma/prisma.service';
import { configureApp } from '../../app-setup';
import { readModuleGraph } from '../../release-artifact/release-artifact-graph';

import { SearchService } from '../../search/search.service';
import { sign } from 'jsonwebtoken';
import {
  machineRouteClass,
  requestMachineClass,
} from '../machine-route.helper';
import { MachineCredentialBoundaryGuard } from './machine-credential-boundary.guard';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import {
  MACHINE_FIXTURE_ID,
  machinePayload,
} from './machine-route-payloads.spec-helper';
import { BFF_COOKIE } from '../../auth/bff-http-policy.helper';
import { verifySupabaseToken } from '../../auth/supabase-token-verification.helper';
import { FEATURE_PHONE_PROVIDER_ADAPTERS } from '../../attendance/tertiary-feature-phone.adapter';
import {
  COMM_PROVIDER_STATUS_VERIFIERS,
  ListedProviderStatusVerifiers,
  SandboxHmacStatusVerifier,
} from '../../communication/provider-callback/comm-provider-status-verifier';
import {
  SECRET,
  ACCOUNT,
} from '../../communication/provider-callback/comm-provider-status-fake.spec-helper';
import { ProviderCallbackService } from '../../integrations/provider-callback.service';
import { AbuseBudgetService } from '../abuse-budget/abuse-budget.service';
import { LMS_VIDEO_CALLBACK_ACCOUNTS } from '../../integrations/lms-video-webhook.helper';
import {
  attendanceAdapter,
  attendanceAuthenticate,
  attendanceVerify,
  integrationFixture,
  providerDelivery,
  PROVIDER_FIXTURE_SECRET,
} from './machine-provider-fixtures.spec-helper';
import { paymentFixture } from './machine-provider-fixtures.spec-helper';
import { ProviderCallbackService as PaymentCallbackService } from '../../finance-collection/provider/provider-callback.service';
import { resolveAuthenticatedPrincipal } from './subscription-tenant-resolver';
import { resolveSnapshotPrincipal } from '../../auth/request-authorization-snapshot.helper';

// No environment files, network clients or production credentials in this proof.
const configForRoot = ConfigModule.forRoot.bind(ConfigModule);
jest
  .spyOn(ConfigModule, 'forRoot')
  .mockImplementation((options) =>
    configForRoot({ ...options, ignoreEnvFile: true }),
  );
Object.assign(process.env, {
  NODE_ENV: 'test',
  BFF_WEB_SESSION_ENABLED: 'true',
  BFF_IDLE_TIMEOUT_SECONDS: '1800',
  BFF_ABSOLUTE_TIMEOUT_SECONDS: '3600',
  BFF_SESSION_ACTIVE_KEY_ID: 'test',
  BFF_SESSION_KEYS: 'test',
  BFF_HANDLE_KEY_TEST: Buffer.alloc(32, 11).toString('base64url'),
  BFF_ENCRYPTION_KEY_TEST: Buffer.alloc(32, 12).toString('base64url'),
  BFF_PORTAL_ORIGIN: 'https://portal.brightpath.example',
  SUPABASE_ANON_KEY: 'machine-test-anon-key',
  AUTH_JWKS_VALIDATION: 'dual',
  AUTH_HOOK_SECRET: 'machine-test-hook-secret',
  DATABASE_URL: 'postgresql://test:test@127.0.0.1:1/test?connect_timeout=1',
  SUPABASE_URL: 'https://test.supabase.co',
  BFF_LOGIN_ATTEMPT_SECONDS: '60',
  BFF_REFRESH_ATTEMPT_SECONDS: '30',
  BFF_PROVIDER_TIMEOUT_MS: '10000',
  TRUST_PROXY_HOPS: '1',
  API_PUBLIC_URL: 'https://api.example.test',
  SUPABASE_INTERNAL_URL: 'https://test.supabase.co',
  SUPABASE_SERVICE_ROLE_KEY: 'machine-test-service-role',
  SUPABASE_JWT_SECRET: 'machine-test-user-jwt-secret-32-characters',
  ENCRYPTION_KEY: 'machine-test-encryption-key-32-characters',
  EVENT_FEED_CURSOR_SECRET: 'machine-test-cursor-secret-32-characters',
  FRONTEND_URL: 'http://localhost:8080',
  CRON_SECRET: 'c'.repeat(48),
});
const { AppModule } =
  jest.requireActual<typeof import('../../app.module')>('../../app.module');
const machineRoutes = readModuleGraph(AppModule).controllers.flatMap(
  (controller) => {
    return Object.getOwnPropertyNames(controller.prototype).flatMap((name) => {
      const handler: unknown = Reflect.get(controller.prototype, name);
      if (
        typeof handler !== 'function' ||
        Reflect.getMetadata(METHOD_METADATA, handler) === undefined
      )
        return [];
      const prefix: string = Reflect.getMetadata(PATH_METADATA, controller);
      const path: string = Reflect.getMetadata(PATH_METADATA, handler);
      const method: RequestMethod = Reflect.getMetadata(
        METHOD_METADATA,
        handler,
      );
      const kind = machineRouteClass(controller, handler);
      if (!kind) return [];
      const guards: { name?: string }[] = [
        ...(Reflect.getMetadata(GUARDS_METADATA, controller) ?? []),
        ...(Reflect.getMetadata(GUARDS_METADATA, handler) ?? []),
      ];
      // Preserve real profile denials; the authentication repair must not enable
      // admissions/assets/files/alumni/subscriptions or the disabled auth hook.
      const disabled = guards.some((guard) =>
        [
          'AdmissionsReleaseGuard',
          'AssetJourneyAdmissionGuard',
          'FilesUseProfileGuard',
          'AlumniOecReleaseGuard',
          'ReleaseOperationGuard',
          'CeremonyReleaseGuard',
        ].includes(guard.name ?? ''),
      );
      return [
        {
          controller,
          handler,
          name,
          kind,
          disabled,
          path:
            '/' +
            ['api/v1', prefix, path]
              .map((part) => part.replace(/^\/+|\/+$/g, ''))
              .filter(Boolean)
              .join('/'),
          method,
        },
      ];
    });
  },
);
const cronRoutes = machineRoutes.filter((route) => route.kind === 'cron');
const sharedSecretRoutes = machineRoutes.filter(
  (route) => route.kind !== 'provider' && route.kind !== 'provider-ack',
);
const credentialFor = (kind: string) =>
  kind === 'cron'
    ? process.env.CRON_SECRET
    : kind === 'service-role'
      ? process.env.SUPABASE_SERVICE_ROLE_KEY
      : process.env.AUTH_HOOK_SECRET;

describe('SEC-055 scheduled HTTP transport through the complete AppModule', () => {
  let app: INestApplication;
  const reached: string[] = [];
  const restore: (() => void)[] = [];
  beforeAll(async () => {
    // Replace only job effects, preserving every route/guard metadata item.
    for (const route of sharedSecretRoutes) {
      const probe = () => {
        reached.push(route.path);
        return { reached: true };
      };
      Object.defineProperty(probe, 'name', { value: route.handler.name });
      for (const key of Reflect.getMetadataKeys(route.handler)) {
        Reflect.defineMetadata(
          key,
          Reflect.getMetadata(key, route.handler),
          probe,
        );
      }
      Object.defineProperty(route.controller.prototype, route.name, {
        value: probe,
        configurable: true,
      });
      restore.push(() =>
        Object.defineProperty(route.controller.prototype, route.name, {
          value: route.handler,
          configurable: true,
        }),
      );
    }
    const delegate = {
      findMany: jest.fn().mockResolvedValue([]),
      findFirst: jest.fn().mockResolvedValue(null),
      findUnique: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockResolvedValue({ id: MACHINE_FIXTURE_ID }),
      createMany: jest.fn().mockResolvedValue({ count: 1 }),
    };
    const prisma = new Proxy(
      {
        $connect: async () => undefined,
        $disconnect: async () => undefined,
        $queryRaw: async () => [],
        $executeRaw: async () => 0,
        $transaction: (run: (tx: object) => Promise<unknown>) => run(prisma),
      },
      {
        get(target, key) {
          if (key === 'then') return undefined;
          return Reflect.get(target, key) ?? delegate;
        },
      },
    );
    const module = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PrismaService)
      .useValue(prisma)
      .overrideProvider(SearchService)
      .useValue({})
      .overrideProvider(FEATURE_PHONE_PROVIDER_ADAPTERS)
      .useValue([attendanceAdapter])
      .overrideProvider(COMM_PROVIDER_STATUS_VERIFIERS)
      .useValue(
        new ListedProviderStatusVerifiers([
          new SandboxHmacStatusVerifier('sandbox', ACCOUNT, SECRET, true),
        ]),
      )
      .overrideProvider(ProviderCallbackService)
      .useValue(integrationFixture.service)
      .overrideProvider(PaymentCallbackService)
      .useValue(paymentFixture.callbacks)
      .overrideProvider(AbuseBudgetService)
      .useValue({ reserve: () => Promise.resolve({ allowed: true }) })
      .overrideProvider(LMS_VIDEO_CALLBACK_ACCOUNTS)
      .useValue({
        resolve: (ref: string) =>
          Promise.resolve(
            ref === 'fixture_account'
              ? {
                  accountRef: ref,
                  tenantId: MACHINE_FIXTURE_ID,
                  organizationId: MACHINE_FIXTURE_ID,
                  enabled: true,
                  secrets: { current: PROVIDER_FIXTURE_SECRET, previous: null },
                }
              : null,
          ),
      })
      .compile();
    app = module.createNestApplication({ rawBody: true, logger: false });
    configureApp(app, { skipCors: true });
    await app.init();
  }, 120_000);
  afterAll(async () => {
    await app?.close();
    for (const reset of restore) reset();
    jest.restoreAllMocks();
  });

  it('discovers the scheduled route catalogue from mounted metadata', () => {
    expect(cronRoutes.length).toBeGreaterThan(20);
    expect(machineRoutes).toHaveLength(32);
    expect(cronRoutes).toHaveLength(21);
    expect(new Set(machineRoutes.map((route) => route.kind))).toEqual(
      new Set([
        'cron',
        'service-role',
        'auth-hook',
        'provider',
        'provider-ack',
      ]),
    );
    process.stdout.write(
      `machine_catalogue routes=${machineRoutes.length} cron=${cronRoutes.length} enabled_cron=${cronRoutes.filter((route) => !route.disabled).length} independently_disabled_cron=${cronRoutes.filter((route) => route.disabled).length} classes=5\n`,
    );
  });
  it.each(cronRoutes)(
    '$path accepts the configured cron bearer without a user session',
    async (route) => {
      reached.length = 0;
      const client = request(app.getHttpServer());
      const call =
        route.method === RequestMethod.POST
          ? client.post(route.path)
          : client.get(route.path);
      const response = await call.set(
        'Authorization',
        `Bearer ${process.env.CRON_SECRET}`,
      );
      expect({
        path: route.path,
        status: response.status,
        body: response.body,
      }).toMatchObject({ status: route.disabled ? 401 : 200 });
      expect(reached).toEqual(route.disabled ? [] : [route.path]);
    },
  );
  it.each(cronRoutes)(
    '$path refuses wrong/missing/user credentials before its handler',
    async (route) => {
      for (const headers of [
        {},
        { Authorization: `Bearer ${'x'.repeat(48)}` },
        { Cookie: 'bp_session=user-session' },
        { Authorization: 'Bearer user-token' },
      ]) {
        reached.length = 0;
        const client = request(app.getHttpServer());
        const call =
          route.method === RequestMethod.POST
            ? client.post(route.path)
            : client.get(route.path);
        const response = await call.set(headers);
        expect(response.status).toBeGreaterThanOrEqual(400);
        expect(response.status).toBe(401);
        expect(reached).toEqual([]);
      }
    },
  );

  it.each(sharedSecretRoutes)(
    '$path admits only its own machine credential at the boundary, never a principal',
    async (route) => {
      const machineRequest = {
        headers: { authorization: `Bearer ${credentialFor(route.kind)}` },
        rawHeaders: [],
      };
      const context = new ExecutionContextHost(
        [machineRequest],
        route.controller,
        route.handler,
      );
      expect(new MachineCredentialBoundaryGuard().canActivate(context)).toBe(
        true,
      );
      expect(requestMachineClass(machineRequest)).toBe(route.kind);
      expect(machineRequest).not.toHaveProperty('user');
      expect(await resolveAuthenticatedPrincipal(machineRequest)).toEqual({
        status: 'absent',
      });
      expect(await resolveSnapshotPrincipal(machineRequest)).toBeNull();
      for (const kind of ['cron', 'service-role', 'auth-hook'].filter(
        (kind) => kind !== route.kind,
      )) {
        const foreign = {
          headers: { authorization: `Bearer ${credentialFor(kind)}` },
          rawHeaders: [],
        };
        expect(() =>
          new MachineCredentialBoundaryGuard().canActivate(
            new ExecutionContextHost(
              [foreign],
              route.controller,
              route.handler,
            ),
          ),
        ).toThrow('Unauthorized');
      }
    },
  );

  it('machine credentials never authenticate an unclassified user route', async () => {
    for (const kind of ['cron', 'service-role', 'auth-hook']) {
      expect(
        await resolveAuthenticatedPrincipal({
          headers: { authorization: `Bearer ${credentialFor(kind)}` },
        }),
      ).toEqual({ status: 'unverifiable' });
    }
  });

  it.each(sharedSecretRoutes.filter((route) => route.kind !== 'cron'))(
    '$path reaches the handler with its own secret unless independently disabled',
    async (route) => {
      reached.length = 0;
      const response = await request(app.getHttpServer())
        .post(route.path.replace(':id', MACHINE_FIXTURE_ID))
        .set('Authorization', `Bearer ${credentialFor(route.kind)}`)
        .send(machinePayload(route.controller.name, route.name));
      expect({
        route: route.path,
        status: response.status,
        body: response.body,
      }).toMatchObject({ status: route.disabled ? 401 : 200 });
      expect(reached).toEqual(route.disabled ? [] : [route.path]);
    },
  );

  it('SEC-056 every metadata-classified refusal has one status, registered key and byte size', async () => {
    const userToken = sign(
      {
        sub: MACHINE_FIXTURE_ID,
        role: 'authenticated',
        session_id: 'fixture-session',
      },
      process.env.SUPABASE_JWT_SECRET!,
      {
        audience: 'authenticated',
        issuer: 'https://test.supabase.co/auth/v1',
        expiresIn: '1h',
      },
    );
    expect(await verifySupabaseToken(userToken)).toMatchObject({
      sub: MACHINE_FIXTURE_ID,
      role: 'authenticated',
    });
    const sizes = new Set<number>();
    for (const route of machineRoutes.filter(
      (r) => r.kind !== 'provider-ack',
    )) {
      const providerLabel =
        route.kind === 'provider'
          ? providerDelivery(route.controller.name).label
          : 'sandbox';
      const path = route.path.replace(/:[A-Za-z]+/g, (param) =>
        param === ':id' ? MACHINE_FIXTURE_ID : providerLabel,
      );
      for (const headers of [
        {},
        { Authorization: `Bearer ${'x'.repeat(48)}` },
        { Cookie: `${BFF_COOKIE}=fixture-session` },
        { Authorization: `Bearer ${userToken}` },
        { Authorization: ['Bearer duplicate-one', 'Bearer duplicate-two'] },
        {
          Cookie: `${BFF_COOKIE}=fixture-session`,
          Authorization: `Bearer ${credentialFor('cron')}`,
        },
      ]) {
        reached.length = 0;
        const client = request(app.getHttpServer());
        const call =
          route.method === RequestMethod.POST
            ? client.post(path)
            : client.get(path);
        const response = await call
          .set(headers)
          .set('X-Request-Id', 'attacker-controlled-id')
          .send({});
        expect({
          route: path,
          status: response.status,
          body: response.body,
        }).toMatchObject({
          status: 401,
          body: {
            error: {
              code: 'AUTH.MACHINE.REFUSED',
              message: 'Unauthorized',
              message_key: 'error.auth.machine_refused',
            },
          },
        });
        expect(response.body).not.toHaveProperty('meta.path');
        expect(reached).toEqual([]);
        sizes.add(Buffer.byteLength(response.text));
      }
    }
    expect(sizes.size).toBe(1);
    process.stdout.write(`machine_uniform_refusals sizes=${sizes.size}\n`);
  });

  it('SEC-056 parser failures cannot disclose the machine path or body schema', async () => {
    const path = cronRoutes.find((route) => !route.disabled)?.path;
    expect(path).toBeDefined();
    if (!path) throw new Error('Missing enabled cron fixture');
    const baseline = await request(app.getHttpServer()).get(path);
    for (const raw of [
      '{',
      JSON.stringify({ payload: 'x'.repeat(1_048_576) }),
    ]) {
      reached.length = 0;
      const response = await request(app.getHttpServer())
        .get(path)
        .set('Content-Type', 'application/json')
        .send(raw);
      expect(response.status).toBe(401);
      expect(response.body.error.code).toBe('AUTH.MACHINE.REFUSED');
      expect(Buffer.byteLength(response.text)).toBe(
        Buffer.byteLength(baseline.text),
      );
      expect(response.body).not.toHaveProperty('meta.path');
      expect(reached).toEqual([]);
    }
  });

  it.each(
    machineRoutes.filter(
      (route) => route.kind === 'provider' || route.kind === 'provider-ack',
    ),
  )(
    '$path never accepts unsigned provider bytes as durable evidence',
    async (route) => {
      const delivery = providerDelivery(route.controller.name);
      const before = paymentFixture.db.provider_evidence.rows.length;
      const response = await request(app.getHttpServer())
        .post(route.path.replace(/:[A-Za-z]+/g, delivery.label))
        .set('Content-Type', 'application/json')
        .send(delivery.rawBody.toString('utf8'));
      expect(response.status).toBe(route.kind === 'provider-ack' ? 200 : 401);
      if (route.kind !== 'provider-ack')
        expect(response.body.error.code).toBe('AUTH.MACHINE.REFUSED');
      expect(paymentFixture.db.provider_evidence.rows).toHaveLength(before);
    },
  );

  it.each(
    machineRoutes.filter(
      (route) => route.kind === 'provider' || route.kind === 'provider-ack',
    ),
  )(
    '$path accepts its signed raw bytes even with a provider-owned Bearer header',
    async (route) => {
      const delivery = providerDelivery(route.controller.name);
      const path = route.path.replace(/:[A-Za-z]+/g, delivery.label);
      const response = await request(app.getHttpServer())
        .post(path)
        .set(delivery.headers)
        .set('Authorization', 'Bearer provider-owned-credential')
        .set('Content-Type', 'application/json')
        .send(delivery.rawBody.toString('utf8'));
      expect({
        route: path,
        status: response.status,
        body: response.body,
      }).toMatchObject({ status: 200 });
      if (route.controller.name === 'TertiaryFeaturePhoneController') {
        expect(attendanceAuthenticate).toHaveBeenCalledWith(
          expect.objectContaining({ rawBody: delivery.rawBody }),
        );
        expect(attendanceVerify).toHaveBeenCalled();
      }
      if (route.kind === 'provider-ack') {
        expect(paymentFixture.db.provider_evidence.rows).toHaveLength(1);
      }
    },
  );

  it('SEC-057 attendance authenticates malformed and schema-invalid raw bytes before parsing or validating them', async () => {
    attendanceAuthenticate.mockClear();
    attendanceVerify.mockClear();
    for (const body of ['{', '{}', '{"channel":"not-a-channel"}']) {
      const response = await request(app.getHttpServer())
        .post('/api/v1/integrations/sandbox/attendance')
        .set('Content-Type', 'application/json')
        .send(body);
      expect(response.status).toBe(401);
      expect(response.body.error.code).toBe('AUTH.MACHINE.REFUSED');
      expect(attendanceAuthenticate).toHaveBeenLastCalledWith(
        expect.objectContaining({ rawBody: Buffer.from(body) }),
      );
      expect(attendanceVerify).not.toHaveBeenCalled();
    }
    process.stdout.write('attendance_signature_first verified=3\n');
  });
});
