/**
 * Shared harness of the ADR-007 AC-006 single-503 specs. Real: configureApp,
 * the Nest router and exception layer, HttpExceptionFilter, BffIntakeGate,
 * the surface CredentialChannelGuard, BffWebSessionController, the real
 * BffSessionLifecycle, BffSessionStore (over a $queryRaw double), the real
 * BffProviderExchange (over a fetch double) and BffHttpPolicy. Faked: the
 * database, the identity provider and the stage-one release gate, which
 * refuses with the exported `releaseAuthorityUnavailable()`.
 */
import { randomUUID } from 'node:crypto';
import {
  Injectable,
  ServiceUnavailableException,
  type CanActivate,
  type ExecutionContext,
  type INestApplication,
} from '@nestjs/common';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { PassportModule } from '@nestjs/passport';
import { Test } from '@nestjs/testing';
import type { Request } from 'express';
import request from 'supertest';
import { configureApp } from '../app-setup';
import type { BudgetCharge } from '../auth-ceremonies/auth-abuse-budget.service';
import { CEREMONY_HASH_KEY_VARIABLE } from '../auth-ceremonies/ceremony-lifetimes.config';
import {
  PasswordLoginBudget,
  loadPasswordLoginBudgetConfig,
} from '../auth-ceremonies/password-login-budget.helper';
import { PasswordLoginBudgetGuard } from '../auth-ceremonies/password-login-budget.guard';
import { AbuseBudgetService } from '../common/abuse-budget/abuse-budget.service';
import { HttpExceptionFilter } from '../common/filters/http-exception.filter';
import { CredentialChannelGuard } from '../common/guards/credential-channel.guard';
import { releaseAuthorityUnavailable } from '../common/guards/release-admission.guard';
import { PrismaService } from '../prisma/prisma.service';
import { BffIntakeGate } from './bff-intake.gate';
import { BFF_COOKIE, BffHttpPolicy } from './bff-http-policy.helper';
import { BffProviderExchange } from './bff-provider-exchange.helper';
import { BffSessionAuthenticator } from './bff-session-authenticator';
import { BffSessionCrypto } from './bff-session-crypto.helper';
import { BffSessionLifecycle } from './bff-session-lifecycle.helper';
import { BffSessionStore } from './bff-session.store';
import {
  BFF_SUBJECT_REFERENCE_ENV,
  BffSubjectReference,
} from './bff-subject-reference.helper';
import { BffWebSessionController } from './bff-web-session.controller';
import {
  BFF_WEB_SESSION_RUNTIME,
  type BffWebSessionRuntime,
} from './bff-web-session.runtime';

export const ORIGIN = 'https://portal.brightpath.example';
export const ACCOUNT_ID = '20000000-0000-4000-8000-000000000001';
export const TENANT_ID = '30000000-0000-4000-8000-000000000001';
export const EMAIL = 'staff.private@school.example';
export const PASSWORD = 'correct-horse-battery';
export const KEY_MATERIAL = Buffer.alloc(32, 41).toString('base64url');
export const REFRESH_SECRET = 'refresh-secret-canary';
const BROWSER = {
  Origin: ORIGIN,
  'Sec-Fetch-Site': 'same-origin',
  'Sec-Fetch-Mode': 'cors',
  'Sec-Fetch-Dest': 'empty',
};

export type Route = 'login' | 'refresh' | 'logout';
export type Fault = 'authority' | 'throttle' | 'pool' | null;

/** One failing dependency of the three routes, arranged by `world`. */
export interface World {
  fault: Fault;
  keyed: boolean;
  /** Result of a $queryRaw by the SQL text and its bound values, or a rejection. */
  query: (sql: string, values: unknown[]) => Promise<unknown>;
  store: 'real' | 'stub';
  /** Throws inside the identity provider transport when set. */
  providerDown: boolean;
  /** Plain (non-HTTP) failure of the principal validation. */
  strategyFails: boolean;
  /** The provider's token belongs to another account (a real refusal, 401). */
  strategyOtherAccount?: boolean;
  /** Plain (non-HTTP) failure of the session store's revoke. */
  revokeFails?: boolean;
  /** Bearer token and no cookie (the credential-channel refusal). */
  bearerOnly: boolean;
  /** Answers one provider request by its JSON body; default is a success. */
  provider?: (body: Record<string, string>) => Response;
  /** Receives the JSON body of every provider request. */
  providerLog?: string[];
  /** The address the login request submits; default `EMAIL`. */
  email?: string;
  /** Runs the real PasswordLoginBudget over a recorder and fills this. */
  budgetCharges?: BudgetCharge[][];
}

export const healthy: World = {
  fault: null,
  keyed: true,
  query: (sql) =>
    Promise.resolve(
      sql.includes('auth.users')
        ? [{ id: ACCOUNT_ID }]
        : sql.includes('bff_begin_login')
          ? [{ epoch: 1 }]
          : [{ ok: true }],
    ),
  store: 'stub',
  providerDown: false,
  strategyFails: false,
  bearerOnly: false,
};

const crypto = new BffSessionCrypto('v1', [
  {
    id: 'v1',
    handleKey: Buffer.alloc(32, 19),
    encryptionKey: Buffer.alloc(32, 27),
  },
]);
const policy = new BffHttpPolicy(ORIGIN, 3600, crypto);
export { crypto as sessionCrypto, policy as sessionPolicy };

/** Stage one and the dependency guards, in the order AppModule registers them. */
let activeFault: Fault = null;
@Injectable()
class StageOneGate implements CanActivate {
  canActivate(): boolean {
    if (activeFault === 'authority') throw releaseAuthorityUnavailable();
    return true;
  }
}
@Injectable()
class DependencyGate implements CanActivate {
  canActivate(): boolean {
    if (activeFault === 'throttle')
      throw new ServiceUnavailableException({
        code: 'THROTTLE_STORAGE_UNAVAILABLE',
        message: 'Request limits could not be verified. Please try again.',
      });
    // Prisma/pg pool exhaustion, which the shipped filter sheds as 503.
    if (activeFault === 'pool')
      throw new Error('timeout exceeded when trying to connect');
    return true;
  }
}

export function runtimeOf(world: World): BffWebSessionRuntime {
  const db = { $queryRaw: jest.fn() };
  db.$queryRaw.mockImplementation(
    async (query: { sql?: string; values?: unknown[] }) =>
      world.query(String(query.sql ?? ''), query.values ?? []),
  );
  const now = Date.now();
  const material = {
    binding: {
      sessionId: randomUUID(),
      userId: ACCOUNT_ID,
      scope: 'tenant' as const,
      tenantId: TENANT_ID,
      generation: 0,
    },
    credentials: { accessToken: 'a', refreshToken: REFRESH_SECRET },
    idleExpiresAt: new Date(now + 600_000),
    absoluteExpiresAt: new Date(now + 3_600_000),
  };
  const stub = {
    beginLogin: () => Promise.resolve('attempt'),
    probeAvailable: () => Promise.resolve(),
    create: () =>
      Promise.resolve({
        handle: crypto.createHandle().handle,
        binding: material.binding,
      }),
    load: () => Promise.resolve(material),
    claimRefresh: () => Promise.resolve({ ...material, attemptId: 'attempt' }),
    finishRefresh: () =>
      Promise.resolve({
        handle: crypto.createHandle().handle,
        binding: material.binding,
      }),
    failRefresh: () => Promise.resolve(true),
    revoke: () =>
      world.revokeFails
        ? Promise.reject(new Error(`revoke ${ACCOUNT_ID}`))
        : Promise.resolve(true),
  };
  const store = world.store === 'real' ? new BffSessionStore(db, crypto) : stub;
  const provider = new BffProviderExchange(
    ORIGIN,
    'anon-key-test',
    1000,
    (_url, init) => {
      const sent = typeof init?.body === 'string' ? init.body : '';
      world.providerLog?.push(sent);
      if (world.providerDown)
        return Promise.reject(new Error(`down ${EMAIL} ${PASSWORD}`));
      if (world.provider)
        return Promise.resolve(
          world.provider(JSON.parse(sent) as Record<string, string>),
        );
      return Promise.resolve(
        new Response(
          JSON.stringify({
            token_type: 'bearer',
            access_token: 'a',
            refresh_token: 'r',
          }),
          { status: 200 },
        ),
      );
    },
  );
  const strategy = { validateProviderAccessToken: jest.fn() };
  strategy.validateProviderAccessToken.mockImplementation(() =>
    world.strategyFails
      ? Promise.reject(new Error(`boom ${ACCOUNT_ID}`))
      : Promise.resolve({
          userId: world.strategyOtherAccount
            ? '20000000-0000-4000-8000-0000000000ff'
            : ACCOUNT_ID,
          tenant_id: TENANT_ID,
        }),
  );
  const authenticator = new BffSessionAuthenticator(stub, strategy);
  return {
    policy,
    authenticator,
    idleMs: 900_000,
    subjectReference: BffSubjectReference.fromEnv(
      world.keyed ? { [BFF_SUBJECT_REFERENCE_ENV.key]: KEY_MATERIAL } : {},
    ),
    lifecycle: new BffSessionLifecycle(
      db,
      store,
      provider,
      strategy,
      authenticator,
      {
        idleMs: 900_000,
        absoluteMs: 3_600_000,
        loginAttemptMs: 60_000,
        refreshAttemptMs: 30_000,
      },
      Date.now,
      { refusalFloorMs: 0 },
    ),
  };
}

export async function buildApp(world: World): Promise<INestApplication> {
  activeFault = world.fault;
  process.env.SUPABASE_JWT_SECRET = 'isolated-single-503-test-key-not-prod';
  process.env.SUPABASE_URL = 'https://identity.brightpath.example';
  const budget =
    world.budgetCharges &&
    new PasswordLoginBudget(
      {
        chargeOrdered: (_config, charges) => {
          world.budgetCharges?.push([...charges]);
          return Promise.resolve({
            allowed: true,
            retryAfterSeconds: null,
            refusedAt: null,
            tickets: [],
          });
        },
        release: () => Promise.resolve(),
      },
      loadPasswordLoginBudgetConfig({
        AUTH_PASSWORD_LOGIN_IDENTIFIER_LIMIT: '5',
        AUTH_PASSWORD_LOGIN_IDENTIFIER_WINDOW_SECONDS: '900',
        AUTH_PASSWORD_LOGIN_SOURCE_LIMIT: '60',
        AUTH_PASSWORD_LOGIN_SOURCE_WINDOW_SECONDS: '60',
        AUTH_PASSWORD_LOGIN_GLOBAL_LIMIT: '300',
        AUTH_PASSWORD_LOGIN_GLOBAL_WINDOW_SECONDS: '60',
        [CEREMONY_HASH_KEY_VARIABLE]: Buffer.alloc(32, 7).toString('base64url'),
      }),
    );
  const ref = await Test.createTestingModule({
    imports: [PassportModule],
    controllers: [BffWebSessionController],
    providers: [
      { provide: APP_GUARD, useClass: StageOneGate },
      { provide: APP_GUARD, useClass: BffIntakeGate },
      { provide: APP_GUARD, useClass: CredentialChannelGuard },
      { provide: APP_GUARD, useClass: DependencyGate },
      { provide: APP_FILTER, useClass: HttpExceptionFilter },
      { provide: BFF_WEB_SESSION_RUNTIME, useValue: runtimeOf(world) },
      { provide: PrismaService, useValue: { $queryRaw: jest.fn() } },
      {
        provide: AbuseBudgetService,
        useValue: {
          reserve: () => Promise.resolve({ allowed: true }),
          release: () => Promise.resolve(),
        },
      },
    ],
  })
    .overrideGuard(PasswordLoginBudgetGuard)
    .useValue({
      canActivate: async (context: ExecutionContext) => {
        if (!budget) return true;
        const req = context.switchToHttp().getRequest<Request>();
        const body = (req.body ?? {}) as { email?: unknown };
        await budget.admit(body.email, req.ip || 'unknown');
        return true;
      },
    })
    .compile();
  const app = ref.createNestApplication({ logger: false });
  configureApp(app, { skipCors: true });
  await app.init();
  return app;
}

/** Calls one of the three routes the way its client does. */
export function call(
  app: INestApplication,
  route: Route,
  world: World,
): request.Test {
  const agent = request(app.getHttpServer() as Parameters<typeof request>[0]);
  const path = `/api/v1/auth/web-session/${route}`;
  if (world.bearerOnly)
    return agent
      .post(path)
      .set({ ...BROWSER, Authorization: 'Bearer a.b.c' })
      .send(
        route === 'login'
          ? { email: world.email ?? EMAIL, password: PASSWORD }
          : {},
      );
  if (route === 'login')
    return agent
      .post(path)
      .set(BROWSER)
      .send({ email: world.email ?? EMAIL, password: PASSWORD });
  const handle = crypto.createHandle().handle;
  return agent.post(path).set({
    ...BROWSER,
    Cookie: `${BFF_COOKIE}=${handle}`,
    'X-BP-CSRF': policy.csrfToken(handle),
  });
}

const PER_REQUEST = [
  'date',
  'x-request-id',
  'content-length',
  'etag',
  'connection',
  'keep-alive',
];

/** Everything a caller sees except per-request values and its own path. */
export function seen(r: request.Response): unknown {
  const headers: Record<string, unknown> = { ...r.headers };
  for (const k of PER_REQUEST) delete headers[k];
  const body = r.body as {
    success?: boolean;
    error?: Record<string, unknown>;
    meta?: Record<string, unknown>;
  };
  const error = body?.error ? { ...body.error } : undefined;
  if (error) {
    delete error.correlation_id;
    delete error.request_id;
  }
  const meta = body?.meta ? { ...body.meta } : undefined;
  if (meta) {
    delete meta.timestamp;
    delete meta.path;
  }
  return { status: r.status, headers, error, meta, success: body?.success };
}

/** Every cause a caller of the three routes can see as a 503. */
export interface Cause {
  name: string;
  route: Route;
  /** Server-log token of the cause. */
  token: string;
  world: Partial<World>;
}

const down = (): Promise<never> =>
  Promise.reject(new Error(`connection refused ${EMAIL} ${ACCOUNT_ID}`));
const only =
  (needle: string) =>
  (sql: string, values: unknown[]): Promise<unknown> =>
    sql.includes(needle) ? down() : healthy.query(sql, values);

export const CAUSES: Cause[] = (['login', 'refresh', 'logout'] as const)
  .flatMap((route): Cause[] => [
    {
      name: `${route}: release authority unavailable`,
      route,
      token: 'release_authority_unavailable',
      world: { fault: 'authority' },
    },
    {
      name: `${route}: dependency guard unavailable (throttle storage)`,
      route,
      token: 'dependency_unavailable code=THROTTLE_STORAGE_UNAVAILABLE',
      world: { fault: 'throttle' },
    },
    {
      name: `${route}: connection pool saturated`,
      route,
      token: 'pool_saturated',
      world: { fault: 'pool' },
    },
    {
      name: `${route}: session store unavailable`,
      route,
      token: 'session_store_unavailable',
      world: {
        store: 'real',
        query:
          route === 'login'
            ? only('bff_begin_login')
            : route === 'refresh'
              ? only('bff_read_session')
              : only('bff_revoke_session'),
      },
    },
    {
      name: `${route}: session schema not applied`,
      route,
      token: 'session_schema_pending',
      world: {
        store: 'real',
        query: (sql, values) => {
          const bad =
            route === 'login'
              ? 'bff_begin_login'
              : route === 'refresh'
                ? 'bff_read_session'
                : 'bff_revoke_session';
          return sql.includes(bad)
            ? Promise.reject(new Error('function public.bff does not exist'))
            : healthy.query(sql, values);
        },
      },
    },
  ])
  .concat([
    {
      name: 'login: credential channel refused (Bearer alone)',
      route: 'login',
      token: 'credential_channel_refused',
      world: { bearerOnly: true },
    },
    {
      name: 'login: subject-reference key missing',
      route: 'login',
      token: 'subject_reference_key_missing',
      world: { keyed: false },
    },
    {
      name: 'refresh: subject-reference key missing',
      route: 'refresh',
      token: 'subject_reference_key_missing',
      world: { keyed: false },
    },
    {
      name: 'login: identity lookup unavailable',
      route: 'login',
      token: 'identity_lookup_unavailable',
      world: { query: only('auth.users') },
    },
    {
      name: 'login: identity provider unavailable',
      route: 'login',
      token: 'identity_provider_unavailable',
      world: { providerDown: true },
    },
    {
      name: 'refresh: identity provider unavailable',
      route: 'refresh',
      token: 'identity_provider_unavailable',
      world: { providerDown: true },
    },
    {
      name: 'login: principal validation failed with a non-HTTP error',
      route: 'login',
      token: 'sign_in_unclassified_failure',
      world: { strategyFails: true },
    },
    {
      name: 'refresh: principal validation failed with a non-HTTP error',
      route: 'refresh',
      token: 'refresh_unclassified_failure',
      world: { strategyFails: true },
    },
    {
      name: 'logout: session revoke failed with a non-HTTP error',
      route: 'logout',
      token: 'logout_unclassified_failure',
      world: { revokeFails: true },
    },
  ]);

export const withWorld = (patch: Partial<World>): World => ({
  ...healthy,
  ...patch,
});
