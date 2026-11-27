import {
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import { BffSessionLifecycle } from '../auth/bff-session-lifecycle.helper';
import { AuthAbuseBudgetService } from './auth-abuse-budget.service';
import { APPROVED_ENV } from './auth-ceremonies.fixtures.spec-helper';
import {
  loadPasswordLoginBudgetConfig,
  PasswordLoginBudget,
} from './password-login-budget.helper';

/** O-05-3 planning values, supplied as env in tests (never code defaults). */
export const PASSWORD_BUDGET_ENV: Record<string, string> = {
  AUTH_PASSWORD_LOGIN_IDENTIFIER_LIMIT: '5',
  AUTH_PASSWORD_LOGIN_IDENTIFIER_WINDOW_SECONDS: '900',
  AUTH_PASSWORD_LOGIN_SOURCE_LIMIT: '60',
  AUTH_PASSWORD_LOGIN_SOURCE_WINDOW_SECONDS: '60',
  AUTH_PASSWORD_LOGIN_GLOBAL_LIMIT: '300',
  AUTH_PASSWORD_LOGIN_GLOBAL_WINDOW_SECONDS: '60',
  AUTH_CEREMONY_HASH_KEY: APPROVED_ENV.AUTH_CEREMONY_HASH_KEY,
};

export const STAFF_ID = '20000000-0000-4000-8000-000000000001';
export const TENANT_ID = '30000000-0000-4000-8000-000000000001';

/** One durable budget table shared by every "instance" (Postgres twin). */
export function sharedBudgetTable() {
  const rows = new Map<string, number>();
  const seen: unknown[][] = [];
  let failing = false;
  const db = {
    $queryRaw: async (sql: { values?: unknown[] }) => {
      if (failing) throw new Error('connection reset');
      const values = sql.values ?? [];
      seen.push(values);
      const k = String(values[0]);
      const n = (rows.get(k) ?? 0) + 1;
      rows.set(k, n);
      return [{ count: n }];
    },
  };
  return {
    db: db as unknown as PrismaService,
    seen,
    fail: () => {
      failing = true;
    },
  };
}

export type Subject = 'valid' | 'unknown' | 'disabled' | 'credential-less';

/**
 * Sandbox identity provider + auth.users twin. Only `valid` holds a password
 * the provider accepts; disabled and credential-less subjects exist in
 * auth.users but the provider rejects them, as the real provider does.
 */
export class SandboxPasswordProvider {
  calls: Array<{ email: string; password: string }> = [];
  outage = false;
  readonly accounts = new Map<
    string,
    { id: string; password: string | null; disabled: boolean }
  >([
    [
      'staff@school.example',
      { id: STAFF_ID, password: 'correct horse', disabled: false },
    ],
    [
      'disabled@school.example',
      {
        id: '20000000-0000-4000-8000-000000000002',
        password: 'x',
        disabled: true,
      },
    ],
    [
      'nocred@school.example',
      {
        id: '20000000-0000-4000-8000-000000000003',
        password: null,
        disabled: false,
      },
    ],
  ]);

  setPassword(email: string, password: string) {
    const a = this.accounts.get(email);
    if (a) a.password = password;
  }

  async password(email: string, password: string) {
    this.calls.push({ email, password });
    if (this.outage) {
      throw new ServiceUnavailableException('Identity provider is unavailable');
    }
    const a = this.accounts.get(email);
    if (!a || a.disabled || a.password === null || a.password !== password) {
      throw new UnauthorizedException('Authentication failed');
    }
    return { accessToken: `access:${a.id}`, refreshToken: `refresh:${a.id}` };
  }
  async refresh(): Promise<never> {
    throw new UnauthorizedException('Authentication failed');
  }
}

export interface Harness {
  provider: SandboxPasswordProvider;
  budgetTable: ReturnType<typeof sharedBudgetTable>;
  lifecycle: BffSessionLifecycle;
  writes: unknown[];
  /** Guard-then-lifecycle, as BffWebSessionController.login composes them. */
  signIn(
    email: string,
    password: string,
    source: string,
    instance?: 0 | 1,
  ): Promise<unknown>;
}

export function passwordLoginHarness(
  env: Record<string, string> = PASSWORD_BUDGET_ENV,
): Harness {
  const provider = new SandboxPasswordProvider();
  const budgetTable = sharedBudgetTable();
  const writes: unknown[] = [];
  const db = {
    $queryRaw: async (sql: { values?: unknown[] }) => {
      const email = String(sql.values?.[0] ?? '').toLowerCase();
      const a = provider.accounts.get(email);
      return a ? [{ id: a.id }] : [];
    },
  };
  const store = {
    beginLogin: async (userId: string) => {
      writes.push({ op: 'beginLogin', userId });
      return 'attempt';
    },
    create: async (_a: unknown, binding: unknown, credentials: unknown) => {
      writes.push({ op: 'create', binding, credentials });
      return { handle: 'opaque-handle', binding };
    },
    load: async () => {
      throw new UnauthorizedException();
    },
    claimRefresh: async () => {
      throw new UnauthorizedException();
    },
    finishRefresh: async () => {
      throw new UnauthorizedException();
    },
    failRefresh: async () => true,
    revoke: async () => true,
  };
  const strategy = {
    validateProviderAccessToken: async (token: string) => ({
      userId: token.slice('access:'.length),
      sub: token.slice('access:'.length),
      tenant_id: TENANT_ID,
    }),
  };
  const authenticator = {
    authenticate: async () => ({
      userId: STAFF_ID,
      tenant_id: TENANT_ID,
      role: 'teacher',
    }),
  };
  const lifecycle = new BffSessionLifecycle(
    db as never,
    store as never,
    provider,
    strategy as never,
    authenticator as never,
    {
      idleMs: 600000,
      absoluteMs: 3600000,
      loginAttemptMs: 30000,
      refreshAttemptMs: 10000,
    },
    () => 0,
    // The INV-SEC-082 refusal floor has its own spec; these budget cases send
    // many sequential refusals and assert outcomes, not latency.
    { refusalFloorMs: 0 },
  );
  const config = loadPasswordLoginBudgetConfig(env);
  const instances = [
    new PasswordLoginBudget(new AuthAbuseBudgetService(budgetTable.db), config),
    new PasswordLoginBudget(new AuthAbuseBudgetService(budgetTable.db), config),
  ];
  return {
    provider,
    budgetTable,
    lifecycle,
    writes,
    async signIn(email, password, source, instance = 0) {
      await instances[instance].admit(email, source);
      return lifecycle.passwordLogin(email, password);
    },
  };
}

/** Captures the HTTP-visible shape of a thrown Nest/Domain exception. */
export async function outcome(
  p: Promise<unknown>,
): Promise<{ status: number; body: unknown }> {
  try {
    await p;
    return { status: 200, body: null };
  } catch (e) {
    const err = e as { getStatus?: () => number; getResponse?: () => unknown };
    return {
      status: err.getStatus?.() ?? 500,
      body: err.getResponse?.() ?? null,
    };
  }
}
