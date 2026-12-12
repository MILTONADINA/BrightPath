import { INestApplication, Logger } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import type { NextFunction, Request, Response } from 'express';
import request from 'supertest';
import { IdempotencyInterceptor } from '../common/interceptors/idempotency.interceptor';
import { LoggingInterceptor } from '../common/interceptors/logging.interceptor';
import { ResponseInterceptor } from '../common/interceptors/response.interceptor';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { RecentReauthGuard } from '../auth/recent-reauth.guard';
import { SchoolCapabilityGuard } from '../auth/role-grants/school-capability.guard';
import {
  API_REPLAY_RETENTION_ENV,
  API_REPLAY_WINDOW_ENV,
} from '../common/api-replay/api-replay-window.config';
import { IdentityInvitationsController } from './identity-invitations.controller';
import {
  PlatformAdministratorInvitationsController,
  PlatformInvitationGate,
} from './platform-administrator-invitations.controller';
import { InvitationIssueGate } from './identity-invitation-gates.guard';
import { IdentityInvitationsService } from './identity-invitations.service';

/**
 * INV-SEC-218 through the real request pipeline: the global response,
 * idempotency and logging interceptors run around both issuing routes. The
 * one-time link must reach the issuer once and must never be persisted in
 * `idempotency_keys`, replayed from it, or logged. (The helper-level specs call
 * the handler directly and so never run these layers.)
 */
const CANARY = 'CANARYTOKEN-pipeline';
const LINK = `https://portal.example/accept#t=${CANARY}&purpose=setup`;
const TENANT = '00000000-0000-4000-8000-00000000000a';
const ORG = '00000000-0000-4000-8000-0000000000b1';
const SCHOOL_BODY = {
  intent_id: 'intent-pipeline-1',
  organization_id: ORG,
  contact_email: 'ada@school.example',
  capability_ceiling_ref: 'ceil-1',
};
const PLATFORM_BODY = {
  intent_id: 'intent-pipeline-2',
  leaf_school_id: ORG,
  contact_email: 'ada@school.example',
};
const ROUTES = [
  {
    name: 'POST /identity/invitations',
    path: '/identity/invitations',
    body: SCHOOL_BODY,
  },
  {
    name: 'POST /platform/tenants/:tenantId/administrator-invitations',
    path: `/platform/tenants/${TENANT}/administrator-invitations`,
    body: PLATFORM_BODY,
  },
];

function idempotencyStore() {
  const rows = new Map<
    string,
    { response: unknown } & Record<string, unknown>
  >();
  const same = (a: unknown, b: unknown) =>
    JSON.stringify(a) === JSON.stringify(b);
  const collision = Object.assign(new Error('unique'), { code: 'P2002' });
  return {
    rows,
    prisma: {
      idempotency_keys: {
        create: ({
          data,
        }: {
          data: { key: string } & Record<string, unknown>;
        }) => {
          if (rows.has(data.key)) return Promise.reject(collision);
          rows.set(data.key, { response: null, ...data });
          return Promise.resolve({});
        },
        findFirst: ({ where }: { where: { key: string } }) =>
          Promise.resolve(rows.get(where.key) ?? null),
        update: ({ where, data }: { where: { key: string }; data: object }) => {
          const row = rows.get(where.key);
          if (!row) return Promise.reject(new Error('missing row'));
          rows.set(where.key, { ...row, ...data });
          return Promise.resolve({});
        },
        updateMany: ({
          where,
          data,
        }: {
          where: { key: string; response?: { equals: unknown } };
          data: object;
        }) => {
          const row = rows.get(where.key);
          if (
            !row ||
            (where.response && !same(row.response, where.response.equals))
          )
            return Promise.resolve({ count: 0 });
          rows.set(where.key, { ...row, ...data });
          return Promise.resolve({ count: 1 });
        },
        deleteMany: ({ where }: { where: { key: string } }) =>
          Promise.resolve({ count: rows.delete(where.key) ? 1 : 0 }),
      },
    },
  };
}

describe('INV-SEC-218 invitation link through the real request pipeline', () => {
  let app: INestApplication;
  let rows: ReturnType<typeof idempotencyStore>['rows'];
  const issueCalls = jest.fn();
  const logged: string[] = [];
  const saved = {
    window: process.env[API_REPLAY_WINDOW_ENV],
    retention: process.env[API_REPLAY_RETENTION_ENV],
  };

  // Models the helper's own intent replay: link on first sight of an intent only.
  const seen = new Set<string>();
  const issuedOnce = (body: { intent_id: string }) => {
    issueCalls(body.intent_id);
    const first = !seen.has(body.intent_id);
    seen.add(body.intent_id);
    return Promise.resolve({
      id: 'inv-1',
      state: 'pending',
      expires_at: new Date('2026-06-01T00:00:00.000Z'),
      version: 1,
      ...(first
        ? { setup_link: LINK, link_shown: true }
        : { link_shown: false }),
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
        IdentityInvitationsController,
        PlatformAdministratorInvitationsController,
      ],
      providers: [
        { provide: PrismaService, useValue: store.prisma },
        {
          provide: IdentityInvitationsService,
          useValue: {
            issue: (_ctx: unknown, body: { intent_id: string }) =>
              issuedOnce(body),
            issuePlatformAdministrator: (
              _actor: unknown,
              _tenant: string,
              body: { intent_id: string },
            ) => issuedOnce(body),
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
      .overrideGuard(InvitationIssueGate)
      .useValue(allow)
      .overrideGuard(SchoolCapabilityGuard)
      .useValue(allow)
      .overrideGuard(RecentReauthGuard)
      .useValue(allow)
      .overrideGuard(PlatformInvitationGate)
      .useValue(allow)
      .compile();
    app = moduleRef.createNestApplication();
    app.use((req: Request, _res: Response, next: NextFunction) => {
      Object.assign(req, {
        user: {
          sub: 'actor-1',
          tenant_id: TENANT,
          email: 'actor@school.example',
        },
        organizationScope: { tenantWide: true, organizationIds: [] },
        authorizedRoles: ['school_admin'],
      });
      next();
    });
    await app.init();
  });

  beforeEach(() => {
    issueCalls.mockClear();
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

  describe.each(ROUTES)('$name', ({ path, body }) => {
    it('first issue returns the link once with no-store; nothing persisted or logged holds the token', async () => {
      const res = await post(path, body, body.intent_id).expect(201);
      expect(res.headers['cache-control']).toMatch(/no-store/);
      expect(res.body.data.setup_link).toBe(LINK);
      expect(res.body.data.link_shown).toBe(true);
      expect(JSON.stringify([...rows.values()])).not.toContain(CANARY);
      expect(logged.join('\n')).not.toContain(CANARY);
    });

    it('a replay with the same Idempotency-Key returns no link (answered by the intent, not a cache)', async () => {
      await post(path, body, body.intent_id).expect(201);
      const replay = await post(path, body, body.intent_id).expect(201);
      expect(replay.headers['cache-control']).toMatch(/no-store/);
      expect(replay.body.data.link_shown).toBe(false);
      expect(replay.body.data.setup_link).toBeUndefined();
      expect(JSON.stringify(replay.body)).not.toContain(CANARY);
      // The replay reached the issuing service: no cached body answered it.
      expect(issueCalls).toHaveBeenCalledTimes(2);
      expect(JSON.stringify([...rows.values()])).not.toContain(CANARY);
      expect(logged.join('\n')).not.toContain(CANARY);
    });
  });
});
