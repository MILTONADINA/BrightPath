import {
  ForbiddenException,
  INestApplication,
  Logger,
  ValidationPipe,
} from '@nestjs/common';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { GUARDS_METADATA, HEADERS_METADATA } from '@nestjs/common/constants';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import type { NextFunction, Request, Response } from 'express';
import request from 'supertest';
import { IdempotencyInterceptor } from '../common/interceptors/idempotency.interceptor';
import { LoggingInterceptor } from '../common/interceptors/logging.interceptor';
import { ResponseInterceptor } from '../common/interceptors/response.interceptor';
import { SKIP_IDEMPOTENCY_KEY } from '../common/skip-idempotency.decorator';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { RecentReauthGuard } from '../auth/recent-reauth.guard';
import {
  SCHOOL_CAPABILITY_KEY,
  SchoolCapabilityGuard,
} from '../auth/role-grants/school-capability.guard';
import { elevationPurposeFor } from '../auth/web-credentials/elevation-purpose-routes';
import {
  API_REPLAY_RETENTION_ENV,
  API_REPLAY_WINDOW_ENV,
} from '../common/api-replay/api-replay-window.config';
import {
  ADMIN,
  grantPrisma,
  grantStoreFake,
  SCHOOL_A,
  SCHOOL_A2,
  seedGrant,
  STAFF,
  TENANT_A,
} from '../auth/role-grants/role-grants.spec-helper';
import { InvitationReissueGate } from './identity-invitation-gates.guard';
import { InvitationReissueCapabilityGuard } from './identity-invitation-gates.guard';
import { IdentityInvitationReissueController } from './identity-invitation-reissue.controller';
import { IdentityInvitationsService } from './identity-invitations.service';
import { IdentityRecoveryAssistController } from './identity-recovery-assist.controller';
import { RecoveryAssistGate } from './identity-recovery-assist.gate';
import { IdentityRecoveryAssistService } from './identity-recovery-assist.service';
import { idempotencyStore } from './identity-invitation-pipeline.spec-helper';

/**
 * INV-SEC-220 and INV-SEC-221 through the real request pipeline: the response,
 * logging and idempotency interceptors and the validation pipe run around the
 * two staff-delivered link routes. The link must reach the actor once, with
 * no-store, and must never be persisted in `idempotency_keys`, replayed from
 * it, or logged.
 */
const CANARY = 'CANARYTOKEN-staff-link';
const TENANT = '00000000-0000-4000-8000-00000000000a';
const USER = '00000000-0000-4000-8000-0000000000c1';
const INVITATION = '00000000-0000-4000-8000-0000000000d1';
const INTENT_1 = '00000000-0000-4000-8000-0000000000e1';
const INTENT_2 = '00000000-0000-4000-8000-0000000000e2';
const RECOVERY_LINK = `https://portal.example/auth/recovery#token=${CANARY}`;
const SETUP_LINK = `https://portal.example/accept#t=${CANARY}&purpose=setup`;

const ROUTES = [
  {
    name: 'POST /identity/users/:userId/recovery-link',
    path: `/identity/users/${USER}/recovery-link`,
    body: (intent: string) => ({ intent_id: intent }),
    linkField: 'recovery_link',
    link: RECOVERY_LINK,
  },
  {
    name: 'POST /identity/invitations/:id/reissue',
    path: `/identity/invitations/${INVITATION}/reissue`,
    body: (intent: string) => ({ intent_id: intent, expected_version: 1 }),
    linkField: 'setup_link',
    link: SETUP_LINK,
  },
] as const;

describe('INV-SEC-220 / INV-SEC-221 staff links through the real request pipeline', () => {
  let app: INestApplication;
  let rows: ReturnType<typeof idempotencyStore>['rows'];
  const serviceCalls = jest.fn();
  const logged: string[] = [];
  const saved = {
    window: process.env[API_REPLAY_WINDOW_ENV],
    retention: process.env[API_REPLAY_RETENTION_ENV],
  };
  // Models the services' own intent replay: link on first sight of an intent only.
  const seen = new Set<string>();
  const answer = (intent: string, field: string, link: string) => {
    serviceCalls(intent);
    const first = !seen.has(intent);
    seen.add(intent);
    return Promise.resolve({
      id: INVITATION,
      user_id: USER,
      state: 'pending',
      expires_at: new Date('2026-06-01T00:00:00.000Z'),
      version: 1,
      ...(first ? { [field]: link, link_shown: true } : { link_shown: false }),
    });
  };

  beforeAll(async () => {
    process.env[API_REPLAY_WINDOW_ENV] = String(24 * 60 * 60 * 1000);
    process.env[API_REPLAY_RETENTION_ENV] = String(48 * 60 * 60 * 1000);
    for (const level of ['log', 'warn', 'error', 'debug', 'verbose'] as const) {
      jest
        .spyOn(Logger.prototype, level)
        .mockImplementation((...args: unknown[]) => {
          logged.push(args.map((a) => JSON.stringify(a)).join(' '));
        });
    }
    const store = idempotencyStore();
    rows = store.rows;
    const allow = { canActivate: () => true };
    const moduleRef = await Test.createTestingModule({
      controllers: [
        IdentityRecoveryAssistController,
        IdentityInvitationReissueController,
      ],
      providers: [
        { provide: PrismaService, useValue: store.prisma },
        {
          provide: IdentityRecoveryAssistService,
          useValue: {
            issue: (_c: unknown, _u: string, b: { intent_id: string }) =>
              answer(b.intent_id, 'recovery_link', RECOVERY_LINK),
          },
        },
        {
          provide: IdentityInvitationsService,
          useValue: {
            reissue: (_c: unknown, _id: string, b: { intent_id: string }) =>
              answer(b.intent_id, 'setup_link', SETUP_LINK),
          },
        },
        // Same order as production: response and logging wrap idempotency.
        { provide: APP_INTERCEPTOR, useClass: ResponseInterceptor },
        { provide: APP_INTERCEPTOR, useClass: LoggingInterceptor },
        { provide: APP_INTERCEPTOR, useClass: IdempotencyInterceptor },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue(allow)
      .overrideGuard(RolesGuard)
      .useValue(allow)
      .overrideGuard(RecoveryAssistGate)
      .useValue(allow)
      .overrideGuard(InvitationReissueGate)
      .useValue(allow)
      .overrideGuard(SchoolCapabilityGuard)
      .useValue(allow)
      .overrideGuard(InvitationReissueCapabilityGuard)
      .useValue(allow)
      .overrideGuard(RecentReauthGuard)
      .useValue(allow)
      .compile();
    app = moduleRef.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    app.use((req: Request, _res: Response, next: NextFunction) => {
      Object.assign(req, {
        user: { sub: 'actor-1', tenant_id: TENANT },
        organizationScope: { tenantWide: false, organizationIds: [] },
        authorizedRoles: ['school_admin'],
      });
      next();
    });
    await app.init();
  });

  beforeEach(() => {
    serviceCalls.mockClear();
    seen.clear();
    rows.clear();
    logged.length = 0;
  });

  afterAll(async () => {
    await app.close();
    jest.restoreAllMocks();
    for (const [name, value] of [
      [API_REPLAY_WINDOW_ENV, saved.window],
      [API_REPLAY_RETENTION_ENV, saved.retention],
    ] as const) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
  });

  const post = (path: string, body: object, key: string) =>
    request(app.getHttpServer())
      .post(path)
      .set('Idempotency-Key', key)
      .send(body);

  describe.each(ROUTES)('$name', (route) => {
    it('returns the link once with no-store; nothing persisted or logged holds the token', async () => {
      const res = await post(route.path, route.body(INTENT_1), INTENT_1).expect(
        201,
      );
      expect(res.headers['cache-control']).toMatch(/no-store/);
      expect(res.body.data[route.linkField]).toBe(route.link);
      expect(res.body.data.link_shown).toBe(true);
      expect(JSON.stringify([...rows.values()])).not.toContain(CANARY);
      expect(logged.join('\n')).not.toContain(CANARY);
    });

    it('a repeat with the same Idempotency-Key reaches the service and gets no link', async () => {
      await post(route.path, route.body(INTENT_1), INTENT_1).expect(201);
      const replay = await post(
        route.path,
        route.body(INTENT_1),
        INTENT_1,
      ).expect(201);
      expect(replay.headers['cache-control']).toMatch(/no-store/);
      expect(replay.body.data.link_shown).toBe(false);
      expect(replay.body.data[route.linkField]).toBeUndefined();
      expect(JSON.stringify(replay.body)).not.toContain(CANARY);
      expect(serviceCalls).toHaveBeenCalledTimes(2);
      expect(JSON.stringify([...rows.values()])).not.toContain(CANARY);
      expect(logged.join('\n')).not.toContain(CANARY);
    });

    it('a new intent is a new issue and shows its own link', async () => {
      await post(route.path, route.body(INTENT_1), INTENT_1).expect(201);
      const next = await post(
        route.path,
        route.body(INTENT_2),
        INTENT_2,
      ).expect(201);
      expect(next.body.data.link_shown).toBe(true);
    });

    it('refuses a body without a valid intent before the service runs', async () => {
      await post(route.path, { intent_id: 'not-a-uuid' }, 'k').expect(400);
      await post(route.path, {}, 'k2').expect(400);
      expect(serviceCalls).not.toHaveBeenCalled();
    });
  });

  it('refuses a malformed path id before the service runs', async () => {
    await post(
      '/identity/users/not-a-uuid/recovery-link',
      ROUTES[0].body(INTENT_1),
      'k',
    ).expect(400);
    await post(
      '/identity/invitations/not-a-uuid/reissue',
      ROUTES[1].body(INTENT_1),
      'k',
    ).expect(400);
    expect(serviceCalls).not.toHaveBeenCalled();
  });
});

describe('INV-SEC-220 / INV-SEC-221 route declarations', () => {
  const handler = (
    controller: { prototype: object },
    name: string,
  ): ((...args: never[]) => unknown) =>
    (controller.prototype as Record<string, (...args: never[]) => unknown>)[
      name
    ];

  it.each([
    [
      IdentityRecoveryAssistController,
      'issue',
      'BP-IDENTITY-RECOVERY-ASSIST-001',
      [RecoveryAssistGate, SchoolCapabilityGuard, RecentReauthGuard],
    ],
    [
      IdentityInvitationReissueController,
      'reissue',
      'BP-INVITATION-REISSUE-001',
      [
        InvitationReissueGate,
        SchoolCapabilityGuard,
        InvitationReissueCapabilityGuard,
        RecentReauthGuard,
      ],
    ],
  ] as const)(
    '%p.%s: release gate first, capability next, step-up last, no-store, never idempotency-cached, step-up purpose mapped',
    (controller, name, capability, guards) => {
      const h = handler(controller, name);
      expect(Reflect.getMetadata(GUARDS_METADATA, h)).toEqual(guards);
      expect(Reflect.getMetadata(SCHOOL_CAPABILITY_KEY, h)).toEqual([
        capability,
      ]);
      expect(Reflect.getMetadata(HEADERS_METADATA, h)).toEqual([
        { name: 'Cache-Control', value: 'no-store' },
      ]);
      expect(Reflect.getMetadata(SKIP_IDEMPOTENCY_KEY, h)).toBe(true);
      expect(elevationPurposeFor(controller.name, name)).toBe('ROLE_GRANT');
    },
  );
});

describe('INV-SEC-221 InvitationReissueCapabilityGuard', () => {
  function build() {
    const db = grantStoreFake();
    seedGrant(db, { principal_id: ADMIN, role: 'school_administrator' });
    seedGrant(db, {
      principal_id: ADMIN,
      role: 'school_administrator',
      organization_id: SCHOOL_A2,
    });
    seedGrant(db, { principal_id: STAFF, role: 'teacher' });
    const prisma = grantPrisma(db);
    jest
      .spyOn(prisma.access_grant_revocations, 'findMany')
      .mockImplementation(
        jest.fn().mockImplementation(db.access_grant_revocations.findMany),
      );
    jest
      .spyOn(prisma.organizations, 'findMany')
      .mockImplementation(
        jest.fn().mockImplementation(db.organizations.findMany),
      );
    return { db, guard: new InvitationReissueCapabilityGuard(prisma) };
  }
  const run = (
    guard: InvitationReissueCapabilityGuard,
    sub: string,
    organizationIds: string[],
  ) => {
    const req = {
      user: { sub, tenant_id: TENANT_A },
      organizationScope: { tenantWide: false, organizationIds },
    };
    const context = new ExecutionContextHost([req]);
    return guard.canActivate(context).then(() => req.organizationScope);
  };

  it('narrows the school scope to the schools where the actor holds the revoke capability', async () => {
    const t = build();
    await expect(run(t.guard, ADMIN, [SCHOOL_A, SCHOOL_A2])).resolves.toEqual({
      tenantWide: false,
      organizationIds: [SCHOOL_A, SCHOOL_A2],
    });
    await expect(run(t.guard, ADMIN, [SCHOOL_A])).resolves.toEqual({
      tenantWide: false,
      organizationIds: [SCHOOL_A],
    });
  });

  it('refuses an actor who holds the issue capability but not the revoke capability, and a school where only one is held', async () => {
    const t = build();
    await expect(run(t.guard, STAFF, [SCHOOL_A])).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    await expect(
      run(t.guard, ADMIN, ['1b000000-0000-4000-8000-00000000001b']),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});
