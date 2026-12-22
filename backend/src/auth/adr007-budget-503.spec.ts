import { Logger, type INestApplication } from '@nestjs/common';

let configurationEnv: NodeJS.ProcessEnv;
beforeAll(() => {
  configurationEnv = { ...process.env };
  Object.assign(process.env, {
    TRUST_PROXY_HOPS: '0',
    API_PUBLIC_URL: 'https://api.example.test',
  });
});
afterAll(() => {
  process.env = configurationEnv;
});
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { PassportModule } from '@nestjs/passport';
import { getStorageToken } from '@nestjs/throttler';
import { Test } from '@nestjs/testing';
import { configureApp } from '../app-setup';
import { PasswordLoginBudgetGuard } from '../auth-ceremonies/password-login-budget.guard';
import { ProductionSignalService } from '../audit/production-signal.service';
import { AbuseBudgetService } from '../common/abuse-budget/abuse-budget.service';
import { HttpExceptionFilter } from '../common/filters/http-exception.filter';
import { CredentialChannelGuard } from '../common/guards/credential-channel.guard';
import { LoginBudgetGuard } from '../common/session-custody/login-budget.guard';
import { PostgresThrottlerStorage } from '../cache/postgres-throttler.storage';
import { PrismaService } from '../prisma/prisma.service';
import { BffIntakeGate } from './bff-intake.gate';
import { BffWebSessionController } from './bff-web-session.controller';
import { BFF_WEB_SESSION_RUNTIME } from './bff-web-session.runtime';
import {
  ACCOUNT_ID,
  EMAIL,
  PASSWORD,
  buildApp,
  call,
  runtimeOf,
  seen,
  withWorld,
} from './adr007-preprincipal-503.spec-helper';

/**
 * The login-budget and abuse-budget refusals of sign-in, driven through the
 * real route (BffIntakeGate, surface CredentialChannelGuard, the real
 * LoginBudgetGuard over the real PostgresThrottlerStorage, the controller's
 * real PasswordLoginBudgetGuard and AbuseBudgetGuard over the real
 * AbuseBudgetService, the real handler and the route filter). Only the
 * database behind them fails. A 503 must equal the registered refusal of the
 * same route byte for byte (ADR-007 AC-006) and log its own cause token; a
 * budget that does not answer 503 is pinned to what it does answer.
 */
const LOGIN_ENV = {
  AUTH_LOGIN_IDENTIFIER_LIMIT: '5',
  AUTH_LOGIN_IDENTIFIER_WINDOW_SECONDS: '900',
  AUTH_LOGIN_ADDRESS_LIMIT_PER_MINUTE: '60',
  AUTH_LOGIN_GLOBAL_LIMIT_PER_MINUTE: '300',
};
const PASSWORD_ENV = {
  AUTH_PASSWORD_LOGIN_IDENTIFIER_LIMIT: '5',
  AUTH_PASSWORD_LOGIN_IDENTIFIER_WINDOW_SECONDS: '900',
  AUTH_PASSWORD_LOGIN_SOURCE_LIMIT: '60',
  AUTH_PASSWORD_LOGIN_SOURCE_WINDOW_SECONDS: '60',
  AUTH_PASSWORD_LOGIN_GLOBAL_LIMIT: '300',
  AUTH_PASSWORD_LOGIN_GLOBAL_WINDOW_SECONDS: '60',
  AUTH_CEREMONY_HASH_KEY: Buffer.alloc(32, 7).toString('base64url'),
};
const MANAGED = [...Object.keys(LOGIN_ENV), ...Object.keys(PASSWORD_ENV)];

interface Setup {
  env: Record<string, string>;
  /** The database behind the login budget's throttler storage. */
  storageDown: boolean;
  /** The database behind the password-login and abuse budgets. */
  databaseDown: boolean;
}

const database = (down: boolean) => ({
  $queryRaw: () =>
    down
      ? Promise.reject(new Error(`connection refused ${EMAIL} ${ACCOUNT_ID}`))
      : Promise.resolve([{ count: 1 }]),
  $transaction: () =>
    down
      ? Promise.reject(new Error('connection refused'))
      : Promise.resolve([true]),
});

async function drive(
  setup: Setup,
  budgets: { password: 'real' | 'allow'; abuse: 'real' | 'allow' },
): Promise<{ response: unknown; status: number; lines: string[] }> {
  const saved = new Map(MANAGED.map((k) => [k, process.env[k]]));
  for (const k of MANAGED) delete process.env[k];
  Object.assign(process.env, setup.env);
  const lines: string[] = [];
  const spy = jest
    .spyOn(Logger.prototype, 'warn')
    .mockImplementation((...args: unknown[]) => {
      lines.push(args.map((a) => String(a)).join(' '));
    });
  const errors = jest
    .spyOn(Logger.prototype, 'error')
    .mockImplementation(() => undefined);
  let app: INestApplication | undefined;
  try {
    const world = withWorld({});
    // The budgets run their real code over databases that are down.
    const db = database(setup.databaseDown);
    const storageDb = database(setup.storageDown);
    let builder = Test.createTestingModule({
      imports: [PassportModule],
      controllers: [BffWebSessionController],
      providers: [
        { provide: APP_GUARD, useClass: BffIntakeGate },
        { provide: APP_GUARD, useClass: CredentialChannelGuard },
        { provide: APP_GUARD, useClass: LoginBudgetGuard },
        { provide: APP_FILTER, useClass: HttpExceptionFilter },
        { provide: BFF_WEB_SESSION_RUNTIME, useValue: runtimeOf(world) },
        { provide: PrismaService, useValue: db },
        { provide: 'STORAGE_DATABASE', useValue: storageDb },
        {
          provide: getStorageToken(),
          inject: ['STORAGE_DATABASE'],
          useFactory: (prisma: PrismaService) =>
            setup.storageDown
              ? new PostgresThrottlerStorage(prisma)
              : {
                  increment: () =>
                    Promise.resolve({
                      totalHits: 1,
                      timeToExpire: 60,
                      isBlocked: false,
                      timeToBlockExpire: 0,
                    }),
                },
        },
        { provide: ProductionSignalService, useValue: { record: jest.fn() } },
        AbuseBudgetService,
      ],
    });
    if (budgets.password === 'allow')
      builder = builder
        .overrideGuard(PasswordLoginBudgetGuard)
        .useValue({ canActivate: () => true });
    const ref = await builder.compile();
    app = ref.createNestApplication({ logger: false });
    configureApp(app, { skipCors: true });
    await app.init();
    const res = await call(app, 'login', world);
    return { response: seen(res), status: res.status, lines };
  } finally {
    if (app) await app.close();
    spy.mockRestore();
    errors.mockRestore();
    for (const [k, v] of saved)
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
  }
}

async function registeredLogin(): Promise<unknown> {
  const world = withWorld({ fault: 'authority' });
  const app = await buildApp(world);
  try {
    return seen(await call(app, 'login', world));
  } finally {
    await app.close();
  }
}

const tokens = (lines: string[]): string[] =>
  lines.filter((l) => l.includes('preprincipal_unavailable'));

describe('the login budget 503s of sign-in are the registered refusal', () => {
  let reference: unknown;
  beforeAll(async () => {
    reference = await registeredLogin();
  });

  it('the reference is the registered 503', () => {
    expect(reference).toMatchObject({
      status: 503,
      error: { code: 'RELEASE_AUTHORITY_UNAVAILABLE' },
    });
  });

  it('budget variables unbound: AUTH.BUDGET.UNCONFIGURED becomes the registered body and logs its code', async () => {
    const out = await drive(
      { env: {}, storageDown: false, databaseDown: false },
      { password: 'allow', abuse: 'allow' },
    );
    expect(out.response).toEqual(reference);
    expect(tokens(out.lines)).toEqual([
      'preprincipal_unavailable cause=dependency_unavailable code=AUTH.BUDGET.UNCONFIGURED',
    ]);
  });

  it('throttler storage down behind a configured login budget: the registered body and its own code', async () => {
    const out = await drive(
      { env: LOGIN_ENV, storageDown: true, databaseDown: false },
      { password: 'allow', abuse: 'allow' },
    );
    expect(out.response).toEqual(reference);
    expect(tokens(out.lines)).toEqual([
      'preprincipal_unavailable cause=dependency_unavailable code=THROTTLE_STORAGE_UNAVAILABLE',
    ]);
    for (const secret of [EMAIL, ACCOUNT_ID, PASSWORD])
      expect(out.lines.filter((l) => l.includes(secret))).toEqual([]);
  });
});

describe('the password-login and abuse budgets do not answer 503', () => {
  it('password-login budget unconfigured is the generic 429, not a 503', async () => {
    const out = await drive(
      { env: LOGIN_ENV, storageDown: false, databaseDown: false },
      { password: 'real', abuse: 'allow' },
    );
    expect(out.status).toBe(429);
    expect(out.response).toMatchObject({
      error: { code: 'AUTH.CEREMONY.BUDGET_EXHAUSTED' },
    });
    expect(tokens(out.lines)).toEqual([]);
  });

  it('password-login budget store down is the same generic 429, not a 503', async () => {
    const out = await drive(
      {
        env: { ...LOGIN_ENV, ...PASSWORD_ENV },
        storageDown: false,
        databaseDown: true,
      },
      { password: 'real', abuse: 'allow' },
    );
    expect(out.status).toBe(429);
    expect(out.response).toMatchObject({
      error: { code: 'AUTH.CEREMONY.BUDGET_EXHAUSTED' },
    });
    expect(tokens(out.lines)).toEqual([]);
  });

  it('abuse budget store down degrades to the per-origin cap and sign-in proceeds', async () => {
    const out = await drive(
      { env: LOGIN_ENV, storageDown: false, databaseDown: true },
      { password: 'allow', abuse: 'real' },
    );
    expect(out.status).toBe(200);
    expect(out.lines).toContain(
      'abuse budget store unavailable; degraded origin cap',
    );
    expect(tokens(out.lines)).toEqual([]);
  });
});
