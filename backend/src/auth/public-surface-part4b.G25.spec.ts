import {
  type INestApplication,
  type Provider,
  type Type,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { createHash } from 'node:crypto';
import request = require('supertest');
import { AppController } from '../app.controller';
import { AppService } from '../app.service';
import { AdmissionsLeadPublicController } from '../admissions/admissions-lead-public.controller';
import { AdmissionsLeadIntakeService } from '../admissions/admissions-lead-intake.service';
import { AdmissionsReleaseGuard } from '../admissions/admissions-release.guard';
import { ADMISSIONS_LEAD_INTAKE_TARGET } from '../admissions/admissions-lead-intake-target';
import { AuditService } from '../audit/audit.service';
import { SupabaseStrategy } from './supabase.strategy';
import {
  PRODUCT_ANALYTICS_APPROVAL,
  PRODUCT_ANALYTICS_SINK,
  ProductAnalyticsGate,
} from '../analytics/product-analytics-gate';
import { RateLimitService } from '../cache/rate-limit.service';
import { CeremonyReleaseGuard } from '../auth-ceremonies/ceremony-release.guard';
import { AuthAbuseBudgetService } from '../auth-ceremonies/auth-abuse-budget.service';
import { AuthCeremonyStore } from '../auth-ceremonies/auth-ceremony.store';
import { CEREMONY_CONFIG } from '../auth-ceremonies/ceremony-config.provider';
import { type CeremonyConfigResult } from '../auth-ceremonies/ceremony-lifetimes.config';
import {
  CEREMONY_NOTIFIER,
  IDENTITY_PROVIDER_ADAPTER,
} from '../auth-ceremonies/identity-provider.adapter';
import { RecoveryController } from '../auth-ceremonies/recovery.controller';
import { RecoveryCompletionService } from '../auth-ceremonies/recovery-completion.service';
import { RecoveryService } from '../auth-ceremonies/recovery.service';
import { AuthHookController } from '../auth/auth-hook.controller';
import { EncryptionService } from '../common/encryption.service';
import { LogsController } from '../logs/logs.controller';
import { NativeSessionController } from '../auth/native-session.controller';
import { NativeSessionService } from '../auth/native-session.service';
import { NativeOnlineProviderRevoker } from '../auth/native-provider-revocation-helper';
import { PasskeyController } from '../auth/passkey.controller';
import { PasskeyService } from '../auth/passkey.service';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { PrismaService } from '../prisma/prisma.service';
import { SecurityService } from '../security/security.service';

/*
 * G2.5 part 4b: boundary proofs for the nine public/pre-auth routes assigned
 * to this part. Each test drives the real Nest pipeline over HTTP (controller,
 * class and method guards, real service) with PrismaService replaced by a
 * recording port. Nothing reaches a database or provider.
 */

type Statement = { text: string; values: unknown[] };
type Answer = (model: string, operation: string, args: unknown) => unknown;
type Write = {
  model: string;
  operation: string;
  text?: string;
  values?: unknown[];
  args?: unknown;
};

const READS = ['findFirst', 'findUnique', 'findMany', 'count', 'aggregate'];
const WRITE_STATEMENT = /^\s*(INSERT|UPDATE|DELETE)\b|bff_revoke_all/i;
/** Attempt and abuse counters: the only writes the G2.5 ruling accepts. */
const COUNTER_STATEMENT =
  /INSERT INTO public\.(rate_limit|auth_abuse_budgets)\b|UPDATE public\.auth_ceremonies SET attempt_count/;

function statementOf(args: unknown[]): Statement {
  const [first, ...rest] = args;
  if (Array.isArray(first)) return { text: first.join('?'), values: rest };
  if (
    typeof first === 'object' &&
    first !== null &&
    'sql' in first &&
    typeof first.sql === 'string' &&
    'values' in first &&
    Array.isArray(first.values)
  )
    return { text: first.sql, values: first.values };
  return { text: String(first), values: rest };
}

function textOf(args: unknown): string {
  return typeof args === 'object' &&
    args !== null &&
    'text' in args &&
    typeof args.text === 'string'
    ? args.text
    : '';
}

function valuesOf(args: unknown): unknown[] {
  return typeof args === 'object' &&
    args !== null &&
    'values' in args &&
    Array.isArray(args.values)
    ? args.values
    : [];
}

/** Recording Prisma port. Delegates record their own operations; raw SQL is classified by verb. */
function recordingPort(
  answer: Answer = (_m, operation) => (operation === 'raw' ? [] : null),
) {
  const writes: Write[] = [];
  const client: PrismaService = new Proxy(
    Object.create(PrismaService.prototype),
    {
      get: (_target, property) => {
        if (typeof property !== 'string') return undefined;
        if (
          property === 'then' ||
          property === 'toJSON' ||
          property === 'asymmetricMatch' ||
          /^on[A-Z]/.test(property)
        )
          return undefined;
        if (property === '$transaction')
          return (work: (tx: PrismaService) => Promise<unknown>) =>
            work(client);
        if (property.startsWith('$'))
          return (...args: unknown[]) => {
            const statement = statementOf(args);
            if (WRITE_STATEMENT.test(statement.text))
              writes.push({
                model: property,
                operation: 'raw',
                text: statement.text,
                values: statement.values,
              });
            return Promise.resolve(answer(property, 'raw', statement));
          };
        return new Proxy(
          {},
          {
            get: (_delegate, operation) => (args: unknown) => {
              if (typeof operation !== 'string') return undefined;
              if (!READS.includes(operation))
                writes.push({ model: property, operation, args });
              return Promise.resolve(answer(property, operation, args));
            },
          },
        );
      },
    },
  );
  return { prisma: client, writes };
}

type Booted = {
  app: INestApplication;
  writes: Write[];
  close: () => Promise<void>;
};

async function boot(spec: {
  controllers: Type<unknown>[];
  providers?: (prisma: PrismaService) => Provider[];
  answer?: Answer;
  bypass?: Type<{ canActivate: () => boolean }>;
  /** Install the application's global validation pipe (app-setup.ts). */
  productionValidation?: boolean;
}): Promise<Booted> {
  const port = recordingPort(spec.answer);
  let builder = Test.createTestingModule({
    controllers: spec.controllers,
    providers: [
      { provide: PrismaService, useValue: port.prisma },
      ...(spec.providers ? spec.providers(port.prisma) : []),
    ],
  });
  if (spec.bypass)
    builder = builder
      .overrideGuard(spec.bypass)
      .useValue({ canActivate: () => true });
  const module = await builder.compile();
  const app = module.createNestApplication();
  app.setGlobalPrefix('api/v1');
  if (spec.productionValidation)
    app.useGlobalPipes(new BrightPathValidationPipe());
  await app.init();
  return { app, writes: port.writes, close: () => app.close() };
}

const nonCounterWrites = (writes: Write[]) =>
  writes.filter((w) => !(w.text && COUNTER_STATEMENT.test(w.text)));

const CONFIG: CeremonyConfigResult = {
  ok: true,
  config: Object.freeze({
    recoveryLinkTtlSeconds: 900,
    setupLinkTtlSeconds: 86400,
    issuanceLimit: 3,
    issuanceWindowSeconds: 3600,
    claimAttempts: 5,
    verificationLimit: 10,
    verificationWindowSeconds: 600,
    sourceLimit: 20,
    globalLimit: 1000,
    hashKey: Buffer.alloc(32, 7),
  }),
};

const ORIGIN = 'https://portal.example.test';

describe('G2.5 part 4b public surface boundary proofs', () => {
  const saved = {
    relyingPartyId: process.env.WEBAUTHN_RP_ID,
    relyingPartyName: process.env.WEBAUTHN_RP_NAME,
    relyingPartyOrigin: process.env.WEBAUTHN_ORIGIN,
    flags: process.env.BFF_WEB_SESSION_ENABLED,
    ceremonies: process.env.BFF_CEREMONIES_ENABLED,
    hook: process.env.AUTH_HOOK_SECRET,
    frontend: process.env.FRONTEND_URL,
    encryption: process.env.ENCRYPTION_KEY,
    supabaseUrl: process.env.SUPABASE_URL,
  };

  beforeAll(() => {
    process.env.FRONTEND_URL = ORIGIN;
    process.env.WEBAUTHN_RP_ID = 'example.test';
    process.env.WEBAUTHN_RP_NAME = 'Test school';
    process.env.WEBAUTHN_ORIGIN = ORIGIN;
    process.env.AUTH_HOOK_SECRET = 'g25-synthetic-hook-secret-not-a-credential';
    process.env.ENCRYPTION_KEY = 'g25-synthetic-root-not-a-provider-secret';
    // Issuer only: a malformed bearer is refused before any JWKS lookup.
    process.env.SUPABASE_URL = 'https://g25-synthetic.invalid';
  });

  afterAll(() => {
    const restore = (key: string, value: string | undefined) => {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    };
    restore('BFF_WEB_SESSION_ENABLED', saved.flags);
    restore('BFF_CEREMONIES_ENABLED', saved.ceremonies);
    restore('AUTH_HOOK_SECRET', saved.hook);
    restore('FRONTEND_URL', saved.frontend);
    restore('WEBAUTHN_RP_ID', saved.relyingPartyId);
    restore('WEBAUTHN_RP_NAME', saved.relyingPartyName);
    restore('WEBAUTHN_ORIGIN', saved.relyingPartyOrigin);
    restore('ENCRYPTION_KEY', saved.encryption);
    restore('SUPABASE_URL', saved.supabaseUrl);
  });

  // -------------------------------------------------------------------------
  // POST /api/v1/auth/recovery/request and /auth/recovery/complete
  // -------------------------------------------------------------------------
  describe('recovery (RecoveryController)', () => {
    const recoveryProviders = (prisma: PrismaService): Provider[] => [
      RecoveryService,
      RecoveryCompletionService,
      AuthAbuseBudgetService,
      AuthCeremonyStore,
      { provide: CEREMONY_CONFIG, useValue: CONFIG },
      { provide: CEREMONY_NOTIFIER, useValue: { send: async () => true } },
      {
        provide: IDENTITY_PROVIDER_ADAPTER,
        useValue: {
          setPassword: async () => ({ kind: 'ok' }),
          revokeAllSessions: async () => ({ kind: 'ok' }),
        },
      },
      { provide: PrismaService, useValue: prisma },
    ];

    /** Default store answers: counters succeed, no artifact matches. */
    const unknownSubject: Answer = (model, operation, args) => {
      const text = textOf(args);
      if (text.includes('auth_abuse_budgets')) return [{ count: 1 }];
      if (text.includes('INSERT INTO public.auth_ceremonies'))
        return [{ expires_at: new Date(Date.now() + 900_000) }];
      if (model === 'public_users' && operation === 'findMany') return [];
      return [];
    };
    const knownSubject: Answer = (model, operation, args) =>
      model === 'public_users' && operation === 'findMany'
        ? [{ id: 'subject-known' }]
        : unknownSubject(model, operation, args);

    beforeEach(() => {
      process.env.BFF_WEB_SESSION_ENABLED = 'true';
      process.env.BFF_CEREMONIES_ENABLED = 'true';
    });

    it('recovery request is refused by the release guard while the ceremony flags are off', async () => {
      process.env.BFF_WEB_SESSION_ENABLED = 'false';
      const db = await boot({
        controllers: [RecoveryController],
        providers: recoveryProviders,
        answer: knownSubject,
      });
      try {
        const response = await request(db.app.getHttpServer())
          .post('/api/v1/auth/recovery/request')
          .set('Origin', ORIGIN)
          .send({ email: 'known@example.org' });
        expect(response.status).toBe(404);
        expect(JSON.stringify(response.body)).toContain(
          'RELEASE.OPERATION.DISABLED',
        );
        expect(db.writes).toEqual([]);
      } finally {
        await db.close();
      }
    });

    it('recovery request: unknown and known mailboxes receive the identical accepted body', async () => {
      const results = [];
      for (const answer of [unknownSubject, knownSubject]) {
        const db = await boot({
          controllers: [RecoveryController],
          providers: recoveryProviders,
          answer,
        });
        try {
          const response = await request(db.app.getHttpServer())
            .post('/api/v1/auth/recovery/request')
            .set('Origin', ORIGIN)
            .send({ email: 'someone@example.org' });
          results.push({ status: response.status, body: response.body });
        } finally {
          await db.close();
        }
      }
      expect(results).toEqual([
        { status: 202, body: { accepted: true } },
        { status: 202, body: { accepted: true } },
      ]);
    });

    it('recovery request: an unknown mailbox writes only the four issuance budget counters', async () => {
      const db = await boot({
        controllers: [RecoveryController],
        providers: recoveryProviders,
        answer: unknownSubject,
      });
      try {
        await request(db.app.getHttpServer())
          .post('/api/v1/auth/recovery/request')
          .set('Origin', ORIGIN)
          .send({ email: 'unknown@example.org' })
          .expect(202);
        // FR-002 / FR-012: per-(account, source), per-source, per-account
        // ceiling and global counters (CTO-LOGIN-BUDGET-001, narrow to wide).
        const scopes = db.writes.map((w) =>
          (w.values ?? []).find(
            (v) => typeof v === 'string' && v.startsWith('recovery:'),
          ),
        );
        expect(db.writes).toHaveLength(4);
        expect(scopes).toEqual([
          'recovery:pair',
          'recovery:source',
          'recovery:account',
          'recovery:global',
        ]);
      } finally {
        await db.close();
      }
    });

    it('recovery request: a known mailbox writes only the recovery artifact for that account', async () => {
      const db = await boot({
        controllers: [RecoveryController],
        providers: recoveryProviders,
        answer: knownSubject,
      });
      try {
        await request(db.app.getHttpServer())
          .post('/api/v1/auth/recovery/request')
          .set('Origin', ORIGIN)
          .send({ email: 'known@example.org' })
          .expect(202);
        // CTO ruling G25-P4b-002: issuing the link IS the route's specified effect
        // (FR-003). It is scoped by the server to the account that owns the mailbox,
        // touches only the pre-tenant ceremony tables and answers the same 202 as an
        // unknown mailbox (proved above), so it discloses nothing and has no tenant
        // business effect. Exactly these three statements, all for that account:
        const writes = nonCounterWrites(db.writes);
        expect(writes).toHaveLength(3);
        expect(writes[0].text).toContain(
          "UPDATE public.auth_ceremonies SET outcome = 'superseded'",
        );
        expect(writes[1].text).toContain('INSERT INTO public.auth_ceremonies');
        expect(writes[2].text).toContain(
          'INSERT INTO public.auth_ceremony_events',
        );
        for (const w of writes) expect(w.values).toContain('subject-known');
      } finally {
        await db.close();
      }
    });

    it('recovery request throttle metadata pins 10 per minute', () => {
      expect(
        Reflect.getMetadata(
          'THROTTLER:LIMITlong',
          RecoveryController.prototype.request,
        ),
      ).toBe(10);
      expect(
        Reflect.getMetadata(
          'THROTTLER:TTLlong',
          RecoveryController.prototype.request,
        ),
      ).toBe(60000);
    });

    it('recovery complete: a request without Origin is refused before any write', async () => {
      const db = await boot({
        controllers: [RecoveryController],
        providers: recoveryProviders,
        answer: unknownSubject,
      });
      try {
        const response = await request(db.app.getHttpServer())
          .post('/api/v1/auth/recovery/complete')
          .send({
            token: 'anonymous-token',
            new_password: 'synthetic-new-password-1',
            intent_id: '55555555-5555-4555-8555-555555555555',
          });
        expect(response.status).toBe(400);
        expect(db.writes).toEqual([]);
      } finally {
        await db.close();
      }
    });

    it('recovery complete: wrong, expired and foreign links get the identical generic refusal', async () => {
      // The store finds no artifact for these: the SQL predicates (token hash,
      // purpose, origin, expiry) match no row, so there is no account to lock
      // and no artifact attempt to write.
      const results = [];
      const writeSets: Write[][] = [];
      for (const token of ['wrong-token', 'expired-token', 'foreign-token']) {
        const db = await boot({
          controllers: [RecoveryController],
          providers: recoveryProviders,
          answer: unknownSubject,
        });
        try {
          const response = await request(db.app.getHttpServer())
            .post('/api/v1/auth/recovery/complete')
            .set('Origin', ORIGIN)
            .send({
              token,
              new_password: 'synthetic-new-password-1',
              intent_id: '55555555-5555-4555-8555-555555555555',
            });
          results.push({ status: response.status, body: response.body });
          writeSets.push(db.writes);
        } finally {
          await db.close();
        }
      }
      expect(results[0].status).toBe(400);
      expect(results[1]).toEqual(results[0]);
      expect(results[2]).toEqual(results[0]);
      // Only verification counters are written for an unresolved artifact.
      for (const writes of writeSets) {
        expect(nonCounterWrites(writes)).toEqual([]);
        expect(writes).toHaveLength(2);
        expect(writes[0].text).toMatch(
          /INSERT INTO public\.auth_abuse_budgets/,
        );
        expect(writes[1].text).toMatch(
          /INSERT INTO public\.auth_abuse_budgets/,
        );
        expect(
          writes.filter((write) =>
            write.text?.includes(
              'UPDATE public.auth_ceremonies SET attempt_count',
            ),
          ),
        ).toHaveLength(0);
      }
    });

    it('recovery complete throttle metadata pins 10 per minute', () => {
      expect(
        Reflect.getMetadata(
          'THROTTLER:LIMITlong',
          RecoveryController.prototype.completeRecovery,
        ),
      ).toBe(10);
      expect(
        Reflect.getMetadata(
          'THROTTLER:TTLlong',
          RecoveryController.prototype.completeRecovery,
        ),
      ).toBe(60000);
    });
  });

  // -------------------------------------------------------------------------
  // POST /api/v1/auth/native/session/revoke (the capability is the credential)
  // -------------------------------------------------------------------------
  describe('native session revoke (NativeSessionController)', () => {
    const SESSION = '11111111-1111-4111-8111-111111111111';
    const UNKNOWN_SESSION = '44444444-4444-4444-8444-444444444444';
    const USER = '22222222-2222-4222-8222-222222222222';
    const PROVIDER = '33333333-3333-4333-8333-333333333333';
    const capability = (secret: string) =>
      `global.${USER}.${PROVIDER}.${secret}`;
    const digestOf = (value: string) =>
      createHash('sha256').update(value).digest('hex');
    const KNOWN_SECRET = 'A'.repeat(43);
    const WRONG_SECRET = 'B'.repeat(43);

    const nativeProviders = (prisma: PrismaService): Provider[] => [
      {
        provide: NativeSessionService,
        useFactory: () =>
          new NativeSessionService(
            prisma,
            Object.create(NativeOnlineProviderRevoker.prototype),
          ),
      },
    ];

    /** Only the exact capability digest matches a revocation row. */
    const knownCapability =
      (consumedAt: Date | null): Answer =>
      (_model, _operation, args) => {
        const text = textOf(args);
        if (
          text.includes('native_session_revocations') &&
          valuesOf(args).includes(digestOf(capability(KNOWN_SECRET)))
        )
          return [
            {
              session_id: SESSION,
              consumed_at: consumedAt,
              provider_pending: false,
            },
          ];
        return [];
      };

    it('native revoke refuses a Cookie or Authorization channel with the typed 400 and no write', async () => {
      for (const header of ['Cookie', 'Authorization']) {
        const db = await boot({
          controllers: [NativeSessionController],
          providers: nativeProviders,
          answer: knownCapability(null),
        });
        try {
          const response = await request(db.app.getHttpServer())
            .post('/api/v1/auth/native/session/revoke')
            .set(header, header === 'Cookie' ? 'sid=synthetic' : 'Bearer x')
            .send({ sessionId: SESSION, capability: capability(KNOWN_SECRET) });
          expect(response.status).toBe(400);
          expect(response.body).toMatchObject({
            code: 'NATIVE_REVOCATION_REFUSED',
          });
          expect(db.writes).toEqual([]);
        } finally {
          await db.close();
        }
      }
    });

    it('native revoke: unknown and wrong capabilities get the identical typed refusal', async () => {
      const results = [];
      const writeSets: Write[][] = [];
      for (const body of [
        { sessionId: UNKNOWN_SESSION, capability: capability(KNOWN_SECRET) },
        { sessionId: SESSION, capability: capability(WRONG_SECRET) },
      ]) {
        const db = await boot({
          controllers: [NativeSessionController],
          providers: nativeProviders,
          answer: knownCapability(null),
        });
        try {
          const response = await request(db.app.getHttpServer())
            .post('/api/v1/auth/native/session/revoke')
            .send(body);
          results.push({ status: response.status, body: response.body });
          writeSets.push(db.writes);
        } finally {
          await db.close();
        }
      }
      expect(results[0]).toEqual({
        status: 400,
        body: expect.objectContaining({ code: 'NATIVE_REVOCATION_REFUSED' }),
      });
      expect(results[1]).toEqual(results[0]);
      // Only the refusal audit fact (CAPABILITY_REVOKE REJECTED) is written.
      for (const writes of writeSets) {
        expect(writes).toHaveLength(1);
        expect(writes[0].text).toMatch(/^\s*INSERT INTO/);
      }
    });

    it('native revoke: a spent capability replay acknowledges the cutoff and writes only the replay fact', async () => {
      const db = await boot({
        controllers: [NativeSessionController],
        providers: nativeProviders,
        answer: knownCapability(new Date()),
      });
      try {
        const response = await request(db.app.getHttpServer())
          .post('/api/v1/auth/native/session/revoke')
          .send({ sessionId: SESSION, capability: capability(KNOWN_SECRET) })
          .expect(200);
        expect(response.body).toEqual({
          status: 'REVOKED',
          providerRevocation: 'REVOKED',
        });
        expect(db.writes).toHaveLength(1);
      } finally {
        await db.close();
      }
    });

    it('native revoke: a malformed capability is refused 400 by request validation, before the handler, with no write', async () => {
      const db = await boot({
        controllers: [NativeSessionController],
        providers: nativeProviders,
        answer: knownCapability(null),
        productionValidation: true,
      });
      try {
        const response = await request(db.app.getHttpServer())
          .post('/api/v1/auth/native/session/revoke')
          .send({ sessionId: SESSION, capability: 'not-a-capability' });
        // CTO ruling G25-P4b-003: not reachable in production. The request DTO pins
        // the capability pattern (@Matches), and the application's global validation
        // pipe (app-setup.ts) answers 400 before the handler runs. The earlier 401
        // came from a test application booted without that pipe.
        expect(response.status).toBe(400);
        expect(db.writes).toEqual([]);
      } finally {
        await db.close();
      }
    });

    it('native revoke throttle metadata pins 10 per minute', () => {
      expect(
        Reflect.getMetadata(
          'THROTTLER:LIMITlong',
          NativeSessionController.prototype.revoke,
        ),
      ).toBe(10);
      expect(
        Reflect.getMetadata(
          'THROTTLER:TTLlong',
          NativeSessionController.prototype.revoke,
        ),
      ).toBe(60000);
    });
  });

  // -------------------------------------------------------------------------
  // POST /api/v1/internal/auth-hooks/login-attempt (machine credential)
  // -------------------------------------------------------------------------
  describe('login-attempt machine hook (AuthHookController)', () => {
    const body = {
      user_id: '22222222-2222-4222-8222-222222222222',
      ip_address: '203.0.113.9',
      success: false,
    };

    it('login-attempt is refused by the release guard before the machine guard', async () => {
      const security = { recordLoginAttempt: jest.fn(async () => undefined) };
      const db = await boot({
        controllers: [AuthHookController],
        providers: () => [{ provide: SecurityService, useValue: security }],
      });
      try {
        const response = await request(db.app.getHttpServer())
          .post('/api/v1/internal/auth-hooks/login-attempt')
          .send(body);
        expect(response.status).toBe(404);
        expect(JSON.stringify(response.body)).toContain(
          'RELEASE.OPERATION.DISABLED',
        );
        expect(security.recordLoginAttempt).not.toHaveBeenCalled();
        expect(db.writes).toEqual([]);
      } finally {
        await db.close();
      }
    });

    it('login-attempt hook refuses a missing or wrong machine credential before the service', async () => {
      const security = { recordLoginAttempt: jest.fn(async () => undefined) };
      const db = await boot({
        controllers: [AuthHookController],
        providers: () => [{ provide: SecurityService, useValue: security }],
        bypass: CeremonyReleaseGuard,
      });
      try {
        const missing = await request(db.app.getHttpServer())
          .post('/api/v1/internal/auth-hooks/login-attempt')
          .send(body);
        const wrong = await request(db.app.getHttpServer())
          .post('/api/v1/internal/auth-hooks/login-attempt')
          .set('Authorization', 'Bearer not-the-secret')
          .send(body);
        expect(missing.status).toBe(401);
        expect(wrong.status).toBe(401);
        expect(wrong.body).toEqual(missing.body);
        expect(security.recordLoginAttempt).not.toHaveBeenCalled();
        expect(db.writes).toEqual([]);
      } finally {
        await db.close();
      }
    });

    it('login-attempt throttle metadata pins the three platform tiers', () => {
      const handler = AuthHookController.prototype.recordLoginAttempt;
      expect(Reflect.getMetadata('THROTTLER:LIMITshort', handler)).toBe(5);
      expect(Reflect.getMetadata('THROTTLER:TTLshort', handler)).toBe(1000);
      expect(Reflect.getMetadata('THROTTLER:LIMITmedium', handler)).toBe(30);
      expect(Reflect.getMetadata('THROTTLER:TTLmedium', handler)).toBe(10000);
      expect(Reflect.getMetadata('THROTTLER:LIMITlong', handler)).toBe(120);
      expect(Reflect.getMetadata('THROTTLER:TTLlong', handler)).toBe(60000);
    });
  });

  // -------------------------------------------------------------------------
  // POST /api/v1/contact (paused form: always refused, stores nothing)
  // -------------------------------------------------------------------------
  describe('contact form (AppController)', () => {
    it('contact refuses every anonymous submission with the paused 503 and no write', async () => {
      const db = await boot({
        controllers: [AppController],
        providers: () => [AppService],
      });
      try {
        const first = await request(db.app.getHttpServer())
          .post('/api/v1/contact')
          .send({
            name: 'Known Person',
            email: 'known@example.org',
            message: 'Hi there',
          });
        const second = await request(db.app.getHttpServer())
          .post('/api/v1/contact')
          .send({
            name: 'Nobody',
            email: 'unknown@example.org',
            message: 'Hello',
          });
        expect(first.status).toBe(503);
        expect(second.status).toBe(503);
        expect(second.body).toEqual(first.body);
        expect(first.body).toMatchObject({ code: 'CONTACT_FORM_PAUSED' });
        expect(db.writes).toEqual([]);
      } finally {
        await db.close();
      }
    });

    it('contact throttle metadata pins 3 per hour', () => {
      expect(
        Reflect.getMetadata(
          'THROTTLER:LIMITlong',
          AppController.prototype.submitContactForm,
        ),
      ).toBe(3);
      expect(
        Reflect.getMetadata(
          'THROTTLER:TTLlong',
          AppController.prototype.submitContactForm,
        ),
      ).toBe(3600000);
    });
  });

  // -------------------------------------------------------------------------
  // POST /api/v1/public/leads (BP-LEAD-CAPTURE-001)
  // -------------------------------------------------------------------------
  describe('public lead capture (AdmissionsLeadPublicController)', () => {
    const leadProviders = (prisma: PrismaService): Provider[] => [
      AdmissionsLeadIntakeService,
      AuditService,
      RateLimitService,
      ProductAnalyticsGate,
      { provide: PRODUCT_ANALYTICS_APPROVAL, useValue: {} },
      { provide: PRODUCT_ANALYTICS_SINK, useValue: {} },
      {
        provide: ADMISSIONS_LEAD_INTAKE_TARGET,
        useValue: {
          resolve: async (purpose: string) =>
            purpose === 'admissions-known'
              ? {
                  tenantId: '66666666-6666-4666-8666-666666666666',
                  organizationId: '77777777-7777-4777-8777-777777777777',
                }
              : null,
        },
      },
      { provide: PrismaService, useValue: prisma },
    ];
    const lead = (purpose: string) => ({
      purpose,
      channel: 'EMAIL',
      contact_name: 'Synthetic Parent',
      contact_value: 'parent@example.org',
      notice_version: 'v1',
      declares_adult_submitter: true,
    });

    it('public lead is refused by the admissions release guard while no row is admitted', async () => {
      const db = await boot({
        controllers: [AdmissionsLeadPublicController],
        providers: leadProviders,
        answer: () => [{ count: 0 }],
      });
      try {
        const response = await request(db.app.getHttpServer())
          .post('/api/v1/public/leads')
          .send(lead('admissions-known'));
        expect(response.status).toBe(404);
        expect(JSON.stringify(response.body)).toContain(
          'RELEASE.OPERATION.DISABLED',
        );
        expect(db.writes).toEqual([]);
      } finally {
        await db.close();
      }
    });

    it('public lead: unknown and not-accepted submissions answer the identical generic refusal', async () => {
      const results = [];
      const writeSets: Write[][] = [];
      for (const purpose of ['admissions-unknown', 'admissions-known']) {
        const db = await boot({
          controllers: [AdmissionsLeadPublicController],
          providers: leadProviders,
          answer: (_model, _operation, args) =>
            textOf(args).includes('rate_limit') ? [{ count: 1 }] : null,
          bypass: AdmissionsReleaseGuard,
        });
        try {
          const response = await request(db.app.getHttpServer())
            .post('/api/v1/public/leads')
            .send(lead(purpose));
          results.push({ status: response.status, body: response.body });
          writeSets.push(db.writes);
        } finally {
          await db.close();
        }
      }
      expect(results[0].status).toBe(422);
      expect(results[1]).toEqual(results[0]);
      // Unknown purpose: the target refuses before any write.
      expect(writeSets[0]).toEqual([]);
      // Known purpose without a policy row: only the school-scoped counter.
      expect(writeSets[1]).toHaveLength(1);
      expect(writeSets[1][0].text).toMatch(/INSERT INTO public\.rate_limit/);
      expect(writeSets[1][0].values).toContain(
        'admissions-lead:school:77777777-7777-4777-8777-777777777777',
      );
    });

    it('public lead throttle metadata pins 3 per hour', () => {
      expect(
        Reflect.getMetadata(
          'THROTTLER:LIMITlong',
          AdmissionsLeadPublicController.prototype.submit,
        ),
      ).toBe(3);
      expect(
        Reflect.getMetadata(
          'THROTTLER:TTLlong',
          AdmissionsLeadPublicController.prototype.submit,
        ),
      ).toBe(3600000);
    });
  });

  // -------------------------------------------------------------------------
  // POST /api/v1/logs/errors (auth optional; anonymous writes nothing)
  // -------------------------------------------------------------------------
  describe('error log intake (LogsController)', () => {
    it('anonymous error report writes nothing and receives the console-only acknowledgement', async () => {
      const db = await boot({
        controllers: [LogsController],
      });
      try {
        const response = await request(db.app.getHttpServer())
          .post('/api/v1/logs/errors')
          .send({ message: 'synthetic crash before login' })
          .expect(201);
        expect(response.body).toEqual({
          success: true,
          note: 'No tenant context; logged to console',
        });
        expect(db.writes).toEqual([]);
      } finally {
        await db.close();
      }
    });

    it('error log: a present but invalid bearer is refused by the real guard with no write', async () => {
      const db = await boot({
        controllers: [LogsController],
        providers: () => [SupabaseStrategy],
      });
      try {
        const response = await request(db.app.getHttpServer())
          .post('/api/v1/logs/errors')
          .set('Authorization', 'Bearer not-a-jwt')
          .send({ message: 'synthetic crash with a bad token' });
        expect(response.status).toBe(401);
        expect(db.writes).toEqual([]);
      } finally {
        await db.close();
      }
    });

    it('error log throttle metadata pins 30 per minute', () => {
      expect(
        Reflect.getMetadata(
          'THROTTLER:LIMITshort',
          LogsController.prototype.logError,
        ),
      ).toBe(30);
      expect(
        Reflect.getMetadata(
          'THROTTLER:TTLshort',
          LogsController.prototype.logError,
        ),
      ).toBe(60000);
    });
  });

  // -------------------------------------------------------------------------
  // POST /api/v1/auth/passkeys/authentication/{options,verify}
  // -------------------------------------------------------------------------
  describe('passkey login (PasskeyController)', () => {
    const passkeyProviders = (prisma: PrismaService): Provider[] => [
      PasskeyService,
      RateLimitService,
      {
        provide: EncryptionService,
        useValue: Object.create(EncryptionService.prototype),
      },
      { provide: 'SUPABASE_CLIENT', useValue: {} },
      { provide: PrismaService, useValue: prisma },
    ];
    /** Raw SQL: the rate counter answers; any other delegate lookup finds nothing. */
    const counters = (args: unknown) =>
      typeof args === 'object' && args !== null && 'text' in args
        ? textOf(args).includes('rate_limit')
          ? [{ count: 1 }]
          : []
        : null;
    const knownAccount: Answer = (model, operation, args) => {
      if (model === 'profiles' && operation === 'findMany')
        return [
          { id: 'profile-known', tenant_id: 'tenant-known', status: 'active' },
        ];
      if (model === 'tenants' && operation === 'findUnique')
        return { status: 'active', is_active: true };
      if (model === 'webauthn_credentials' && operation === 'findMany')
        return [{ credential_id: 'cred-known', transports: ['internal'] }];
      if (model === 'webauthn_ceremonies' && operation === 'create')
        return { id: 'ceremony-new' };
      return counters(args);
    };
    const unknownAccount: Answer = (model, operation, args) => {
      if (model === 'profiles' && operation === 'findMany') return [];
      if (model === 'webauthn_ceremonies' && operation === 'create')
        return { id: 'ceremony-new' };
      return counters(args);
    };
    const verifyBody = {
      ceremonyId: '88888888-8888-4888-8888-888888888888',
      credentialId: 'cred-known',
      clientDataJSON: 'e30',
      authenticatorData: 'AAAA',
    };

    it('passkey options is refused by the release guard in release 1', async () => {
      const db = await boot({
        controllers: [PasskeyController],
        providers: passkeyProviders,
        answer: knownAccount,
      });
      try {
        const response = await request(db.app.getHttpServer())
          .post('/api/v1/auth/passkeys/authentication/options')
          .send({ email: 'known@example.org' });
        expect(response.status).toBe(404);
        expect(JSON.stringify(response.body)).toContain(
          'RELEASE.OPERATION.DISABLED',
        );
        expect(db.writes).toEqual([]);
      } finally {
        await db.close();
      }
    });

    it('passkey options: unknown and known identifiers receive the same options shape', async () => {
      const results = [];
      for (const answer of [unknownAccount, knownAccount]) {
        const db = await boot({
          controllers: [PasskeyController],
          providers: passkeyProviders,
          answer,
          bypass: CeremonyReleaseGuard,
        });
        try {
          const response = await request(db.app.getHttpServer())
            .post('/api/v1/auth/passkeys/authentication/options')
            .send({ email: 'someone@example.org' });
          results.push({
            status: response.status,
            keys: Object.keys(response.body).sort(),
            allowCredentials:
              response.body.options?.publicKey?.allowCredentials,
          });
        } finally {
          await db.close();
        }
      }
      expect(results[0]).toEqual(results[1]);
      expect(results[0].status).toBe(201);
      expect(results[0].allowCredentials).toEqual([]);
    });

    it('passkey options: an unknown identifier writes only attempt counters and one ownerless ceremony', async () => {
      const db = await boot({
        controllers: [PasskeyController],
        providers: passkeyProviders,
        answer: unknownAccount,
        bypass: CeremonyReleaseGuard,
      });
      try {
        await request(db.app.getHttpServer())
          .post('/api/v1/auth/passkeys/authentication/options')
          .send({ email: 'unknown@example.org' })
          .expect(201);
        // CTO ruling G25-P4b-001: feature 40 FR-009 requires the same answer for a
        // known and an unknown identifier, so every request persists a short-lived
        // pre-tenant ceremony. For an unknown identifier that row is OWNERLESS (no
        // user, no tenant) and keyed only by hashes: it is no tenant effect.
        const writes = nonCounterWrites(db.writes);
        expect(writes.map((w) => `${w.model}.${w.operation}`)).toEqual([
          'webauthn_ceremonies.create',
        ]);
        expect(writes[0].args).toMatchObject({
          data: { kind: 'authentication', user_id: null, tenant_id: null },
        });
      } finally {
        await db.close();
      }
    });

    it('passkey verify: unknown, expired and wrong-credential ceremonies get the identical refusal with no write', async () => {
      const pendingCeremony =
        (expired: boolean): Answer =>
        (model, operation, args) => {
          if (model === 'webauthn_ceremonies' && operation === 'findFirst')
            return expired
              ? null
              : {
                  id: verifyBody.ceremonyId,
                  kind: 'authentication',
                  user_id: 'profile-known',
                  tenant_id: 'tenant-known',
                  state: 'pending',
                  challenge: 'Y2hhbGxlbmdl',
                  credential_id: null,
                  operation_digest: null,
                  expires_at: new Date(Date.now() + 300_000),
                };
          return counters(args);
        };
      const scenarios: Answer[] = [
        (_model, _operation, args) => counters(args),
        pendingCeremony(true),
        pendingCeremony(false),
      ];
      const results = [];
      const writeSets: Write[][] = [];
      for (const answer of scenarios) {
        const db = await boot({
          controllers: [PasskeyController],
          providers: passkeyProviders,
          answer,
          bypass: CeremonyReleaseGuard,
        });
        try {
          const response = await request(db.app.getHttpServer())
            .post('/api/v1/auth/passkeys/authentication/verify')
            .send(verifyBody);
          results.push({ status: response.status, body: response.body });
          writeSets.push(db.writes);
        } finally {
          await db.close();
        }
      }
      expect(results).toHaveLength(scenarios.length);
      for (const [index, result] of results.entries()) {
        expect(result.status).toBe(401);
        expect(result.body).toEqual(results[0].body);
        expect(writeSets[index]).toEqual([]);
      }
    });

    it('passkey throttle metadata pins 10 per minute on both login routes', () => {
      expect(
        Reflect.getMetadata(
          'THROTTLER:LIMITlong',
          PasskeyController.prototype.authenticationOptions,
        ),
      ).toBe(10);
      expect(
        Reflect.getMetadata(
          'THROTTLER:TTLlong',
          PasskeyController.prototype.authenticationOptions,
        ),
      ).toBe(60000);
      expect(
        Reflect.getMetadata(
          'THROTTLER:LIMITlong',
          PasskeyController.prototype.verifyAuthentication,
        ),
      ).toBe(10);
      expect(
        Reflect.getMetadata(
          'THROTTLER:TTLlong',
          PasskeyController.prototype.verifyAuthentication,
        ),
      ).toBe(60000);
    });
  });
});
