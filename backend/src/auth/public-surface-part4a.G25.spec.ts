import {
  INestApplication,
  Provider,
  Type,
  UnauthorizedException,
  ValidationPipe,
} from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import request = require('supertest');
import { PrismaService } from '../prisma/prisma.service';
import { AbuseBudgetService } from '../common/abuse-budget/abuse-budget.service';
import { PasswordLoginBudgetGuard } from '../auth-ceremonies/password-login-budget.guard';
import { RecoveryController } from '../auth-ceremonies/recovery.controller';
import { RecoveryService } from '../auth-ceremonies/recovery.service';
import { RecoveryCompletionService } from '../auth-ceremonies/recovery-completion.service';
import { AuthCeremonyStore } from '../auth-ceremonies/auth-ceremony.store';
import { AuthAbuseBudgetService } from '../auth-ceremonies/auth-abuse-budget.service';
import { ceremonyConfigProvider } from '../auth-ceremonies/ceremony-config.provider';
import { IDENTITY_PROVIDER_ADAPTER } from '../auth-ceremonies/identity-provider.adapter';
import { APPROVED_ENV } from '../auth-ceremonies/auth-ceremonies.fixtures.spec-helper';
import { BffWebSessionController } from './bff-web-session.controller';
import { BffIntakeGate } from './bff-intake.gate';
import {
  BFF_WEB_SESSION_RUNTIME,
  createBffWebSessionRuntime,
} from './bff-web-session.runtime';
import { loadBffConfig, resolveBffKeyVersions } from './bff-config.helper';
import { BffSessionCrypto } from './bff-session-crypto.helper';
import { BFF_COOKIE } from './bff-http-policy.helper';
import { ProviderCeremonyController } from './web-ceremonies/provider-ceremony.controller';
import { RecoveryCeremonyController } from './web-ceremonies/recovery-ceremony.controller';
import {
  WEB_CEREMONIES_RUNTIME,
  createWebCeremoniesRuntime,
} from './web-ceremonies/web-ceremonies.runtime';
import { PROVIDER_CEREMONIES } from './web-ceremonies/ceremony-catalogue';
import {
  recordingBoundary as recordPort,
  throttle,
  type RecordedCall,
} from './public-surface-recording.G25.spec-helper';

/**
 * Preflight G2.5 part 4a: the nine public routes assigned to this part.
 * Every proof boots the real Nest controller and the real service over the
 * recording Prisma port (public-surface-recording.G25.spec-helper.ts) and sends
 * the request over HTTP. Each route asserts the refusal status and body,
 * identical for known and unknown identifiers where non-enumeration is
 * required, and the recorded write set.
 *
 * CTO ruling G25-MACHINE-001: a write is acceptable only when a feature spec
 * requires that exact security fact (attempt counter or denial audit row),
 * it is scoped by the server, and it carries no business effect. Such a write
 * is asserted exactly, with its scope and a citation. Every other write is a
 * finding: the test stays red and the finding is recorded in
 * docs/evidence/preflight-g2-5-part4a-20261130.md.
 *
 * Doubles, all named: the Prisma port (the recorder); the identity provider
 * HTTP exchange (a fetch double that answers 200 only for the known address);
 * the strategy that validates provider tokens; the durable password-login
 * budget guard and the abuse-budget service (admitted, so the guard contracts
 * are NOT proven here); the identity-provider adapter of the link ceremonies
 * (never reached on the refusal paths asserted here).
 */

const ORIGIN = 'https://portal.brightpath.example';
const USER = '00000000-0000-4000-8000-000000000001';
const OTHER_USER = '00000000-0000-4000-8000-000000000002';
const KNOWN_EMAIL = 'known@example.org';
const UNKNOWN_EMAIL = 'unknown@example.org';
const PASSWORD = 'Str0ng!Passw0rd-g25';
const INTENT_UUID = '6f1d2c3a-7b8e-4f9a-8b7c-1d2e3f4a5b6c';
const CEREMONY_STATE = 'B'.repeat(43);
const LINK_TOKEN = 'C'.repeat(43);
const INVITATION_TOKEN = 'd'.repeat(64);
const SAME_ORIGIN = {
  Origin: ORIGIN,
  'Sec-Fetch-Site': 'same-origin',
  'Sec-Fetch-Mode': 'cors',
  'Sec-Fetch-Dest': 'empty',
};

function key(fill: number): string {
  return Buffer.alloc(32, fill).toString('base64url');
}

const ENV: Record<string, string> = {
  ...APPROVED_ENV,
  BFF_WEB_SESSION_ENABLED: 'true',
  BFF_CEREMONIES_ENABLED: 'true',
  BFF_PORTAL_ORIGIN: ORIGIN,
  BFF_SESSION_ACTIVE_KEY_ID: 'v1',
  BFF_SESSION_KEYS: 'v1',
  BFF_HANDLE_KEY_V1: key(1),
  BFF_ENCRYPTION_KEY_V1: key(2),
  BFF_IDLE_TIMEOUT_SECONDS: '900',
  BFF_ABSOLUTE_TIMEOUT_SECONDS: '3600',
  BFF_SUBJECT_REFERENCE_KEY: key(5),
  ENCRYPTION_KEY: 'g25-synthetic-enc-'.padEnd(35, 'x'),
  SUPABASE_URL: 'https://identity.brightpath.example',
  SUPABASE_ANON_KEY: key(3),
  BFF_RECOVERY_LINK_SECONDS: '1800',
  BFF_INVITATION_EXPIRY_SECONDS: '259200',
  BFF_SETUP_LINK_SECONDS: '259200',
  BFF_CEREMONY_ISSUE_LIMIT: '3',
  BFF_CEREMONY_ISSUE_WINDOW_SECONDS: '3600',
  BFF_CEREMONY_CLAIM_ATTEMPTS: '3',
  BFF_VERIFICATION_LIMIT: '3',
  BFF_VERIFICATION_WINDOW_SECONDS: '900',
};

// ---- recorded-port helpers -------------------------------------------------

type Db = Awaited<ReturnType<typeof recordingBoundary>>;

interface RawSql {
  text: string;
  values: unknown[];
}

/** The SQL text and bound values of one Prisma.Sql statement. */
function rawSql(args: unknown): RawSql {
  if (
    !args ||
    typeof args !== 'object' ||
    !('sql' in args) ||
    typeof args.sql !== 'string' ||
    !('values' in args) ||
    !Array.isArray(args.values)
  )
    throw new Error('Expected a Prisma.Sql statement');
  return { text: args.sql, values: args.values };
}

const READ_OPERATIONS = new Set([
  'findFirst',
  'findUnique',
  'findMany',
  'count',
  'aggregate',
  'groupBy',
]);

/**
 * Write-like statements. The recorder counts every $queryRaw as a call, so a
 * raw statement is a write only when its SQL names a mutation or one of the
 * session functions that mutate.
 */
function isWrite(call: RecordedCall): boolean {
  if (call.model !== '$queryRaw') return !READ_OPERATIONS.has(call.operation);
  return /\b(UPDATE|INTO|DELETE)\b|bff_(begin_login|create_session|claim_refresh|finish_refresh|fail_refresh|revoke_session|revoke_all)\(/.test(
    rawSql(call.args).text,
  );
}

function nameOf(call: RecordedCall): string {
  if (call.model !== '$queryRaw') return `${call.model}.${call.operation}`;
  const named = /public\.\w+|(?:FROM|UPDATE|INTO) [\w.]+/.exec(
    rawSql(call.args).text,
  );
  return `$queryRaw ${named ? named[0] : '?'}`;
}

/** Every recorded statement by name; `$transaction` is the container. */
function trace(db: Db): string[] {
  return db.calls.map(nameOf);
}

/**
 * Write-like statements. A `$transaction` is a container that runs its
 * callback's statements, so it is not counted itself.
 */
function writesOf(db: Db): string[] {
  return db.calls
    .filter((call) => call.model !== '$transaction' && isWrite(call))
    .map(nameOf);
}

/** Response body without per-request envelope identifiers and timestamps. */
function stable(body: unknown): unknown {
  return JSON.parse(
    JSON.stringify(body, (key, value: unknown) =>
      key === 'correlation_id' || key === 'request_id' || key === 'timestamp'
        ? undefined
        : value,
    ),
  );
}

type RawRule = [RegExp, (sql: RawSql) => unknown];
type Answer = (model: string, operation: string, args: unknown) => unknown;

function isTransaction(
  value: unknown,
): value is (tx: PrismaService) => unknown {
  return typeof value === 'function';
}

/**
 * Answers each raw statement from its first matching rule. A statement with
 * no rule fails the proof rather than being answered by default. Prisma model
 * calls answer from `models`, and null otherwise.
 */
function answering(
  raw: RawRule[],
  models: Record<string, Record<string, unknown>> = {},
): Answer {
  return (model: string, operation: string, args: unknown): unknown => {
    if (model === '$queryRaw') {
      const sql = rawSql(args);
      const hit = raw.find(([pattern]) => pattern.test(sql.text));
      if (!hit)
        throw new Error(`Unanswered statement: ${sql.text.slice(0, 90)}`);
      return hit[1](sql);
    }
    return models[model]?.[operation] ?? null;
  };
}

/**
 * Opens the recording port. The recorder does not run a `$transaction`
 * callback, so the callback is run here against the same recording port:
 * its statements are recorded, not hidden inside the container call.
 */
async function recordingBoundary(answer: Answer): Promise<Db> {
  const holder: { db?: Db } = {};
  const db = await recordPort((model, operation, args) => {
    if (model === '$transaction' && isTransaction(args)) {
      if (!holder.db) throw new Error('Recording port not yet open');
      return args(holder.db.prisma);
    }
    return answer(model, operation, args);
  });
  holder.db = db;
  return db;
}

/** Replaces the identity-provider HTTP exchange; answers 200 for the known address only. */
function providerFetch(knownBody: Record<string, unknown> | null) {
  return jest
    .spyOn(globalThis, 'fetch')
    .mockImplementation(async (_url, init) => {
      const parsed: unknown = JSON.parse(String(init?.body ?? '{}'));
      const email =
        typeof parsed === 'object' && parsed !== null && 'email' in parsed
          ? parsed.email
          : undefined;
      if (knownBody && email === KNOWN_EMAIL)
        return new Response(JSON.stringify(knownBody), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        });
      return new Response('{}', {
        status: 400,
        headers: { 'content-type': 'application/json' },
      });
    });
}

async function boot(
  db: Db,
  controllers: Type<unknown>[],
  providers: Provider[],
): Promise<INestApplication> {
  const module = await Test.createTestingModule({
    controllers,
    providers: [
      { provide: APP_GUARD, useClass: BffIntakeGate },
      // The intake gate reads the BFF runtime; null = the disabled switch.
      { provide: BFF_WEB_SESSION_RUNTIME, useValue: null },
      { provide: PrismaService, useValue: db.prisma },
      {
        provide: AbuseBudgetService,
        useValue: {
          reserve: async () => ({
            allowed: true,
            suppressAmplification: false,
            configVersion: 'g25-part4a',
          }),
        },
      },
      ...providers,
    ],
  })
    // The durable login budget is its own contract (not proven here).
    .overrideGuard(PasswordLoginBudgetGuard)
    .useValue({ canActivate: () => true })
    .compile();
  const app = module.createNestApplication({ logger: false });
  app.useGlobalPipes(
    new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true }),
  );
  await app.init();
  return app;
}

function bffRuntime(
  db: Db,
  strategy: { validateProviderAccessToken: jest.Mock },
) {
  const config = loadBffConfig(ENV);
  const runtime = createBffWebSessionRuntime(config, ENV, db.prisma, strategy);
  if (!runtime) throw new Error('BFF runtime is disabled in this proof');
  return runtime;
}

/** Lets the detached recovery work (no response dependency) finish. */
async function settle(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 25));
}

const savedEnv = { ...process.env };
// Each case boots a Nest application; the looped proofs need more than the
// 5 s default.
jest.setTimeout(60000);
beforeAll(() => {
  Object.assign(process.env, ENV);
});
afterAll(() => {
  for (const name of Object.keys(ENV)) delete process.env[name];
  Object.assign(process.env, savedEnv);
});
afterEach(() => {
  jest.restoreAllMocks();
});

// ---- POST auth/web-session/login ------------------------------------------

describe('G2.5 part 4a POST /auth/web-session/login', () => {
  type Credential = 'anonymous' | 'wrong' | 'expired' | 'foreign';
  const CREDENTIALS: Credential[] = [
    'anonymous',
    'wrong',
    'expired',
    'foreign',
  ];

  async function run(known: boolean, credential: Credential) {
    const validate = jest.fn(async (token: string) => {
      if (credential === 'expired') throw new UnauthorizedException();
      return {
        userId: credential === 'foreign' ? OTHER_USER : USER,
        tenant_id: null,
        token,
      };
    });
    providerFetch(
      credential === 'wrong'
        ? null
        : {
            token_type: 'bearer',
            access_token: 'at-g25',
            refresh_token: 'rt-g25',
          },
    );
    const db = await recordingBoundary(
      answering([
        [/FROM auth\.users/, () => (known ? [{ id: USER }] : [])],
        [/bff_begin_login/, () => [{ epoch: 0 }]],
        [/bff_read_session/, () => []],
      ]),
    );
    const app = await boot(
      db,
      [BffWebSessionController],
      [
        {
          provide: BFF_WEB_SESSION_RUNTIME,
          useValue: bffRuntime(db, { validateProviderAccessToken: validate }),
        },
      ],
    );
    try {
      const password = credential === 'anonymous' ? '' : PASSWORD;
      const res = await request(app.getHttpServer())
        .post('/auth/web-session/login')
        .set(SAME_ORIGIN)
        .send({ email: known ? KNOWN_EMAIL : UNKNOWN_EMAIL, password });
      return {
        status: res.status,
        body: res.body,
        db,
        validateCalls: validate.mock.calls.length,
      };
    } finally {
      await app.close();
      await db.close();
    }
  }

  it('anonymous/wrong/expired/foreign: known and unknown identifiers get the same refusal; only a known identity records its login attempt', async () => {
    for (const credential of CREDENTIALS) {
      const known = await run(true, credential);
      const unknown = await run(false, credential);
      const expected = credential === 'anonymous' ? 400 : 401;
      expect(known.status).toBe(expected);
      expect(unknown.status).toBe(expected);
      expect(stable(known.body)).toEqual(stable(unknown.body));
      expect(unknown.body).not.toHaveProperty('accessToken');
      // The provider's token is validated only for a known address that the
      // provider accepted: the expired and foreign cases reach the validator.
      expect(unknown.validateCalls).toBe(0);
      expect(known.validateCalls).toBe(
        credential === 'expired' || credential === 'foreign' ? 1 : 0,
      );
      // Unknown identity: one read of the account, one availability probe, and
      // the provider's reserved-address probe. No write.
      expect(writesOf(unknown.db)).toEqual([]);
      // Known identity: the login attempt row is the spec-required write.
      // BFF_SESSION_STORAGE_SPEC.md:98-101 requires the durable login-attempt
      // epoch captured before provider I/O. An anonymous submission is refused
      // by DTO validation before any statement, so it records nothing.
      if (credential === 'anonymous') {
        expect(writesOf(known.db)).toEqual([]);
      } else {
        expect(writesOf(known.db)).toEqual([
          '$queryRaw public.bff_begin_login',
        ]);
        const [attempt] = known.db.calls.filter(isWrite);
        const sql = rawSql(attempt.args);
        expect(sql.values[0]).toBe(USER);
      }
    }
  });
});

// ---- POST auth/web-session/refresh and logout -----------------------------

describe('G2.5 part 4a POST /auth/web-session/refresh and logout', () => {
  it('refresh refuses an absent, unknown, expired and foreign handle with one body and zero writes', async () => {
    const results: Array<{ status: number; body: unknown }> = [];
    const crypto = new BffSessionCrypto(
      ENV.BFF_SESSION_ACTIVE_KEY_ID,
      resolveBffKeyVersions(loadBffConfig(ENV), ENV),
    );
    const presented = crypto.createHandle();
    const foreignDigest = crypto.createHandle().digest;
    // "expired": bff_read_session filters idle and absolute expiry in SQL
    // (supabase/migrations/20260906020000_durable_bff_sessions.sql:105-110),
    // so an expired handle reads no row, exactly like an unknown one.
    const scenarios: Array<{
      label: string;
      cookie: string | null;
      rows: unknown[];
    }> = [
      { label: 'anonymous', cookie: null, rows: [] },
      {
        label: 'unknown',
        cookie: `${BFF_COOKIE}=${presented.handle}`,
        rows: [],
      },
      {
        label: 'expired',
        cookie: `${BFF_COOKIE}=${presented.handle}`,
        rows: [],
      },
      {
        label: 'foreign',
        cookie: `${BFF_COOKIE}=${presented.handle}`,
        rows: [{ handle_hash: foreignDigest, state: 'ACTIVE' }],
      },
    ];
    for (const scenario of scenarios) {
      const db = await recordingBoundary(
        answering([[/bff_read_session/, () => scenario.rows]]),
      );
      const runtime = bffRuntime(db, {
        validateProviderAccessToken: jest.fn(),
      });
      const app = await boot(
        db,
        [BffWebSessionController],
        [{ provide: BFF_WEB_SESSION_RUNTIME, useValue: runtime }],
      );
      try {
        const req = request(app.getHttpServer())
          .post('/auth/web-session/refresh')
          .set(SAME_ORIGIN);
        if (scenario.cookie) {
          // The intake gate requires the CSRF value of the presented handle
          // (bff-http-policy.helper.ts:146-156). Anyone may compute it for a
          // handle they hold, so the service, not the gate, decides.
          req
            .set('Cookie', scenario.cookie)
            .set('x-bp-csrf', runtime.policy.csrfToken(presented.handle));
        }
        const res = await req;
        results.push({ status: res.status, body: res.body });
        expect(writesOf(db)).toEqual([]);
      } finally {
        await app.close();
        await db.close();
      }
    }
    // Anonymous: the intake gate's session-required refusal. The three handle
    // scenarios reach the service and must answer one identical refusal.
    expect(results.map((result) => result.status)).toEqual([
      401, 401, 401, 401,
    ]);
    for (const result of results.slice(1)) {
      expect(stable(result.body)).toEqual(stable(results[1].body));
    }
  });

  it('logout answers 401 without a cookie and, for an unknown or ended handle, the same 204 with one recorded revoke keyed to the presented handle', async () => {
    const crypto = new BffSessionCrypto(
      ENV.BFF_SESSION_ACTIVE_KEY_ID,
      resolveBffKeyVersions(loadBffConfig(ENV), ENV),
    );
    const presented = crypto.createHandle();
    const outcomes: Array<{
      status: number;
      cookie: unknown;
      calls: string[];
    }> = [];
    const anonymous = await recordingBoundary(answering([]));
    const anonymousApp = await boot(
      anonymous,
      [BffWebSessionController],
      [
        {
          provide: BFF_WEB_SESSION_RUNTIME,
          useValue: bffRuntime(anonymous, {
            validateProviderAccessToken: jest.fn(),
          }),
        },
      ],
    );
    try {
      const res = await request(anonymousApp.getHttpServer())
        .post('/auth/web-session/logout')
        .set(SAME_ORIGIN);
      expect(res.status).toBe(401);
      expect(anonymous.calls).toEqual([]);
    } finally {
      await anonymousApp.close();
      await anonymous.close();
    }
    // Unknown handle, and a handle whose session already ended: revoke answers false.
    for (let i = 0; i < 2; i++) {
      const db = await recordingBoundary(
        answering([[/bff_revoke_session/, () => [{ ok: false }]]]),
      );
      const runtime = bffRuntime(db, {
        validateProviderAccessToken: jest.fn(),
      });
      const app = await boot(
        db,
        [BffWebSessionController],
        [{ provide: BFF_WEB_SESSION_RUNTIME, useValue: runtime }],
      );
      try {
        const res = await request(app.getHttpServer())
          .post('/auth/web-session/logout')
          .set(SAME_ORIGIN)
          .set('Cookie', `${BFF_COOKIE}=${presented.handle}`)
          // The intake gate's CSRF value for the presented handle (see refresh).
          .set('x-bp-csrf', runtime.policy.csrfToken(presented.handle));
        outcomes.push({
          status: res.status,
          cookie: res.headers['set-cookie'],
          calls: trace(db),
        });
        // The one recorded statement is the revoke, keyed by the digest of the
        // presented handle. bff_revoke_session returns false and writes no row
        // for a digest with no history (supabase/migrations/20260906020000_durable_bff_sessions.sql:176).
        const [revoke] = db.calls;
        expect(rawSql(revoke.args).values[0]).toBe(presented.digest);
        expect(writesOf(db)).toEqual(['$queryRaw public.bff_revoke_session']);
      } finally {
        await app.close();
        await db.close();
      }
    }
    expect(outcomes[0].status).toBe(204);
    expect(outcomes[1]).toEqual(outcomes[0]);
    expect(String(outcomes[0].cookie)).toContain(`${BFF_COOKIE}=`);
  });
});

// ---- POST auth/web-session/provider/start and callback ---------------------

describe('G2.5 part 4a POST /auth/web-session/provider/start and callback', () => {
  const ceremony = PROVIDER_CEREMONIES[0];

  async function ceremonyBoot(
    db: Db,
    controllers: Type<unknown>[],
  ): Promise<INestApplication> {
    const bff = bffRuntime(db, { validateProviderAccessToken: jest.fn() });
    const ceremonies = createWebCeremoniesRuntime(ENV, bff, db.prisma);
    return boot(db, controllers, [
      { provide: BFF_WEB_SESSION_RUNTIME, useValue: bff },
      { provide: WEB_CEREMONIES_RUNTIME, useValue: ceremonies },
    ]);
  }

  it('start: every ceremony is disabled; anonymous, foreign-origin and same-origin requests get the disabled refusal and record nothing', async () => {
    const scenarios: Array<Record<string, string>> = [
      {},
      { ...SAME_ORIGIN, Origin: 'https://evil.example.org' },
      SAME_ORIGIN,
    ];
    const statuses: number[] = [];
    for (const headers of scenarios) {
      const db = await recordingBoundary(answering([]));
      const app = await ceremonyBoot(db, [ProviderCeremonyController]);
      try {
        const res = await request(app.getHttpServer())
          .post('/auth/web-session/provider/start')
          .set(headers)
          .send({ ceremony, redirect: '/portal' });
        statuses.push(res.status);
        expect(trace(db)).toEqual([]);
      } finally {
        await app.close();
        await db.close();
      }
    }
    // The same-origin request reaches the disabled ceremony (404, no provider
    // call, no attempt write). The others are refused by the intake gate.
    expect(statuses[2]).toBe(404);
    throttle(ProviderCeremonyController.prototype.start, 'long', 10, 60000);
  });

  it('callback: a state that names no attempt records nothing; a state that names a live or expired attempt records exactly its invalidation', async () => {
    const outcomes: Array<{ status: number; body: unknown; writes: string[] }> =
      [];
    const scenarios: Array<{ attempt: unknown }> = [
      { attempt: null },
      {
        attempt: {
          id: 'attempt-live',
          ceremony,
          expires_at: new Date(Date.now() + 60000),
          state: CEREMONY_STATE,
        },
      },
      {
        attempt: {
          id: 'attempt-expired',
          ceremony,
          expires_at: new Date(0),
          state: CEREMONY_STATE,
        },
      },
    ];
    for (const scenario of scenarios) {
      const db = await recordingBoundary(
        answering([], {
          bff_ceremony_attempts: {
            findFirst: scenario.attempt,
            findUnique: scenario.attempt,
            update: scenario.attempt,
            updateMany: { count: 1 },
          },
        }),
      );
      const app = await ceremonyBoot(db, [ProviderCeremonyController]);
      try {
        const res = await request(app.getHttpServer())
          .post('/auth/web-session/provider/callback')
          .set(SAME_ORIGIN)
          .send({
            ceremony,
            state: CEREMONY_STATE,
            code: 'g25-code-value',
            redirect: '/portal',
          });
        outcomes.push({
          status: res.status,
          body: res.body,
          writes: writesOf(db),
        });
      } finally {
        await app.close();
        await db.close();
      }
    }
    // Every outcome is the disabled refusal, with the same body.
    for (const outcome of outcomes) {
      expect(outcome.status).toBe(404);
      expect(outcome.body).toEqual(outcomes[0].body);
    }
    // No attempt named: nothing written. A named attempt: exactly its
    // invalidation. BLUEPRINT candidate SOURCE-BP-CAND-0112 names the
    // "invalidate attempt" signal for a disabled ceremony invocation
    // (docs/architecture/blueprint-reviews/2026-09-13/a-independent.json:19868).
    expect(outcomes[0].writes).toEqual([]);
    expect(outcomes[1].writes).toEqual(['bff_ceremony_attempts.updateMany']);
    expect(outcomes[2].writes).toEqual(['bff_ceremony_attempts.updateMany']);
    throttle(ProviderCeremonyController.prototype.callback, 'long', 10, 60000);
  });
});

// ---- POST auth/web-session/recovery/start, recovery/complete, setup/complete

describe('G2.5 part 4a POST /auth/web-session/recovery/start', () => {
  it('recovery/start answers the identical accepted body for known and unknown addresses; only a known address gets its recovery link', async () => {
    const outcomes: Array<{ status: number; body: unknown; writes: string[] }> =
      [];
    for (const email of [KNOWN_EMAIL, UNKNOWN_EMAIL]) {
      const db = await recordingBoundary(
        answering(
          [
            [
              /FROM auth\.users/,
              () => (email === KNOWN_EMAIL ? [{ id: USER }] : []),
            ],
            // INV-SEC-123: the keyed (account, source) issue budget.
            [
              /auth_abuse_budgets/,
              () => [
                {
                  count: 1,
                  window_start: new Date(0),
                  retry_after_seconds: 3600,
                },
              ],
            ],
          ],
          {
            // FR-032: the return list is empty here, so the own origin passes.
            redirect_allowlist: { findMany: [] },
            bff_ceremony_links: {
              create: {
                id: 'link-1',
                expires_at: new Date(Date.now() + 60000),
              },
              updateMany: { count: 0 },
              findMany: [],
              findFirst: null,
              findUnique: null,
            },
          },
        ),
      );
      const bff = bffRuntime(db, { validateProviderAccessToken: jest.fn() });
      const app = await boot(
        db,
        [RecoveryCeremonyController],
        [
          { provide: BFF_WEB_SESSION_RUNTIME, useValue: bff },
          {
            provide: WEB_CEREMONIES_RUNTIME,
            useValue: createWebCeremoniesRuntime(ENV, bff, db.prisma),
          },
        ],
      );
      try {
        const res = await request(app.getHttpServer())
          .post('/auth/web-session/recovery/start')
          .set(SAME_ORIGIN)
          .send({ email });
        await settle();
        outcomes.push({
          status: res.status,
          body: res.body,
          writes: writesOf(db),
        });
      } finally {
        await app.close();
        await db.close();
      }
    }
    expect(outcomes[0].status).toBe(202);
    expect(outcomes[1].status).toBe(202);
    expect(outcomes[0].body).toEqual(outcomes[1].body);
    throttle(
      RecoveryCeremonyController.prototype.startRecovery,
      'long',
      10,
      60000,
    );
    // CTO ruling G25-P4a-001 (same as G25-P4b-002): issuing the link IS the route's
    // specified effect. It is scoped by the server to the account that owns the
    // address, lives in the pre-tenant ceremony table and answers the same body as
    // an unknown address, so it discloses nothing and has no tenant business effect.
    expect(outcomes[1].writes).toEqual([]);
    // Changed expectation (INV-SEC-123): the pair and account budget counters
    // are written first, and no live link is retired while under the bound.
    expect(outcomes[0].writes).toEqual([
      '$queryRaw INTO public.auth_abuse_budgets',
      '$queryRaw INTO public.auth_abuse_budgets',
      '$executeRaw.raw',
      'bff_ceremony_links.create',
    ]);
  });
});

describe('G2.5 part 4a POST /auth/web-session/recovery/complete', () => {
  it('absent, unknown, expired and foreign-origin links: one generic refusal; only a live link presented from another origin is burned', async () => {
    for (const shape of [
      null,
      'unknown',
      'expired',
      'foreign-origin',
    ] as const) {
      const row = (overrides: Record<string, unknown>) => ({
        id: 'link-1',
        user_id: USER,
        purpose: 'RECOVERY',
        origin: ORIGIN,
        consumed_at: null,
        claimed_at: null,
        claim_intent_id: null,
        invalidated_at: null,
        expires_at: new Date(Date.now() + 60000),
        ...overrides,
      });
      const found =
        shape === 'expired'
          ? row({ expires_at: new Date(0) })
          : shape === 'foreign-origin'
            ? row({ origin: 'https://other-portal.example.org' })
            : null;
      const db = await recordingBoundary(
        answering([], {
          bff_ceremony_links: {
            findUnique: found,
            updateMany: { count: 0 },
          },
        }),
      );
      const bff = bffRuntime(db, { validateProviderAccessToken: jest.fn() });
      const app = await boot(
        db,
        [RecoveryCeremonyController],
        [
          { provide: BFF_WEB_SESSION_RUNTIME, useValue: bff },
          {
            provide: WEB_CEREMONIES_RUNTIME,
            useValue: createWebCeremoniesRuntime(ENV, bff, db.prisma),
          },
        ],
      );
      try {
        const body =
          shape === null
            ? { new_password: PASSWORD, intent_id: INTENT_UUID }
            : {
                token: LINK_TOKEN,
                new_password: PASSWORD,
                intent_id: INTENT_UUID,
              };
        const res = await request(app.getHttpServer())
          .post('/auth/web-session/recovery/complete')
          .set(SAME_ORIGIN)
          .send(body);
        expect(res.status).toBe(400);
        // The lookup of the presented link is reached for every presented token.
        if (shape !== null) {
          expect(trace(db)).toContain('bff_ceremony_links.findUnique');
        }
        // CTO ruling G25-P4a-002: a caller who presents the REAL secret token of a
        // live link from another origin gets that one link invalidated (fail closed:
        // a token seen off its origin is treated as leaked). Only the token holder
        // can cause it, it touches only that pre-tenant link row, and the answer is
        // the same generic refusal. Every other shape writes nothing.
        expect(writesOf(db)).toEqual(
          shape === 'foreign-origin' ? ['bff_ceremony_links.updateMany'] : [],
        );
      } finally {
        await app.close();
        await db.close();
      }
    }
  });

  it('recovery/complete throttle metadata is the ceremony tier', () => {
    throttle(
      RecoveryCeremonyController.prototype.completeRecovery,
      'long',
      10,
      60000,
    );
  });
});

/** These invitation cases run where acceptance is admitted (BM-193). */
const ADMITS_ACCEPTANCE = {
  admitted: new Set(['BP-INVITATION-ACCEPT-001'] as const),
  cellOverrides: {
    'BP-INVITATION-ACCEPT-001': { '005': 'APPLIES' as const },
  },
};

describe('G2.5 part 4a POST /auth/web-session/setup/complete', () => {
  it('setup/complete anonymous, wrong and unknown-invitation: one generic refusal and no write', async () => {
    for (const shape of [null, 'unknown', 'invitation'] as const) {
      const db = await recordingBoundary(
        answering([], {
          bff_ceremony_links: { findUnique: null, updateMany: { count: 0 } },
          identity_invitations: { findUnique: null },
        }),
      );
      const bff = bffRuntime(db, { validateProviderAccessToken: jest.fn() });
      const app = await boot(
        db,
        [RecoveryCeremonyController],
        [
          { provide: BFF_WEB_SESSION_RUNTIME, useValue: bff },
          {
            provide: WEB_CEREMONIES_RUNTIME,
            useValue: createWebCeremoniesRuntime(
              ...[ENV, bff, db.prisma, undefined, undefined, undefined],
              undefined,
              ADMITS_ACCEPTANCE,
            ),
          },
        ],
      );
      try {
        const body =
          shape === null
            ? { new_password: PASSWORD, intent_id: INTENT_UUID }
            : shape === 'invitation'
              ? {
                  token: INVITATION_TOKEN,
                  contact_email: UNKNOWN_EMAIL,
                  new_password: PASSWORD,
                  intent_id: INTENT_UUID,
                }
              : {
                  token: LINK_TOKEN,
                  new_password: PASSWORD,
                  intent_id: INTENT_UUID,
                };
        const res = await request(app.getHttpServer())
          .post('/auth/web-session/setup/complete')
          .set(SAME_ORIGIN)
          .send(body);
        expect(res.status).toBe(400);
        expect(writesOf(db)).toEqual([]);
      } finally {
        await app.close();
        await db.close();
      }
    }
  });

  it('setup/complete: a known invitation with the wrong contact answers the same refusal as an unknown one, with no write', async () => {
    const outcomes: Array<{
      status: number;
      body: unknown;
      writes: string[];
      trace: string[];
    }> = [];
    for (const known of [false, true]) {
      const db = await recordingBoundary(
        answering([], {
          identity_invitations: {
            findUnique: known
              ? {
                  id: 'invite-g25-1',
                  state: 'pending',
                  expires_at: new Date(Date.now() + 60000),
                  // A digest that never matches the presented contact address.
                  intended_contact_digest:
                    'g25-contact-digest-that-never-matches',
                }
              : null,
          },
        }),
      );
      const bff = bffRuntime(db, { validateProviderAccessToken: jest.fn() });
      const app = await boot(
        db,
        [RecoveryCeremonyController],
        [
          { provide: BFF_WEB_SESSION_RUNTIME, useValue: bff },
          {
            provide: WEB_CEREMONIES_RUNTIME,
            useValue: createWebCeremoniesRuntime(
              ...[ENV, bff, db.prisma, undefined, undefined, undefined],
              undefined,
              ADMITS_ACCEPTANCE,
            ),
          },
        ],
      );
      try {
        const res = await request(app.getHttpServer())
          .post('/auth/web-session/setup/complete')
          .set(SAME_ORIGIN)
          .send({
            token: INVITATION_TOKEN,
            contact_email: UNKNOWN_EMAIL,
            new_password: PASSWORD,
            intent_id: INTENT_UUID,
          });
        outcomes.push({
          status: res.status,
          body: res.body,
          writes: writesOf(db),
          trace: trace(db),
        });
      } finally {
        await app.close();
        await db.close();
      }
    }
    expect(outcomes[0].status).toBe(400);
    expect(outcomes[1].status).toBe(400);
    expect(stable(outcomes[1].body)).toEqual(stable(outcomes[0].body));
    expect(outcomes[1].trace).toEqual(['identity_invitations.findUnique']);
    expect(outcomes[0].writes).toEqual([]);
    expect(outcomes[1].writes).toEqual([]);
    throttle(
      RecoveryCeremonyController.prototype.completeSetup,
      'long',
      10,
      60000,
    );
  });
});

// ---- POST auth/setup/complete (pre-principal setup route) -------------------

describe('G2.5 part 4a POST /auth/setup/complete', () => {
  async function setupBoot(db: Db): Promise<INestApplication> {
    return boot(
      db,
      [RecoveryController],
      [
        {
          provide: RecoveryService,
          useValue: Object.create(RecoveryService.prototype),
        },
        RecoveryCompletionService,
        AuthAbuseBudgetService,
        AuthCeremonyStore,
        ceremonyConfigProvider,
        { provide: IDENTITY_PROVIDER_ADAPTER, useValue: {} },
      ],
    );
  }

  it('auth/setup/complete anonymous: a request without its Origin is refused before any statement', async () => {
    const db = await recordingBoundary(answering([]));
    const app = await setupBoot(db);
    try {
      const res = await request(app.getHttpServer())
        .post('/auth/setup/complete')
        .send({
          token: LINK_TOKEN,
          new_password: PASSWORD,
          intent_id: 'intent-g25-0003',
        });
      expect(res.status).toBe(400);
      expect(trace(db)).toEqual([]);
    } finally {
      await app.close();
      await db.close();
    }
  });

  it('auth/setup/complete wrong token: the only writes are the two attempt budgets', async () => {
    const db = await recordingBoundary(
      answering([
        // Budget counters answer their new count; the attempt and the token
        // lookup match no row for an unknown token.
        [/INTO public\.auth_abuse_budgets/, () => [{ count: 1 }]],
        [/public\.auth_ceremonies/, () => []],
      ]),
    );
    const app = await setupBoot(db);
    try {
      const res = await request(app.getHttpServer())
        .post('/auth/setup/complete')
        .set('Origin', ORIGIN)
        .send({
          token: LINK_TOKEN,
          new_password: PASSWORD,
          intent_id: 'intent-g25-0003',
        });
      expect(res.status).toBe(400);
      // CTO ruling G25-P4a-003: both are attempt counters with server-defined scope
      // names. The token budget is keyed by the digest of the presented token, which
      // bounds guesses against one link; a caller cannot aim it at a tenant or at
      // another person's record. No other write is admitted.
      const budgetScopes = db.calls
        .filter(
          (c) =>
            c.model === '$queryRaw' &&
            /INTO public\.auth_abuse_budgets/.test(rawSql(c.args).text),
        )
        .map((c) => rawSql(c.args).values[1]);
      expect([...budgetScopes].sort()).toEqual([
        'setup:verify-source',
        'setup:verify-token',
      ]);
      // The account-lock lookup finds no target: only the two budgets write.
      expect(writesOf(db)).toEqual([
        '$queryRaw INTO public.auth_abuse_budgets',
        '$queryRaw INTO public.auth_abuse_budgets',
      ]);
    } finally {
      await app.close();
      await db.close();
    }
  });

  it('auth/setup/complete throttle metadata is the ceremony tier', () => {
    throttle(RecoveryController.prototype.completeSetup, 'long', 10, 60000);
  });
});
