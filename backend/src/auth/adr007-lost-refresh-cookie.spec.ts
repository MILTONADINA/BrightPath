import request from 'supertest';

let configurationEnv: NodeJS.ProcessEnv;
beforeEach(() => {
  configurationEnv = { ...process.env };
  Object.assign(process.env, {
    TRUST_PROXY_HOPS: '0',
    API_PUBLIC_URL: 'https://api.example.test',
  });
});
afterEach(() => {
  process.env = configurationEnv;
});
import { BFF_COOKIE } from './bff-http-policy.helper';
import type { BffCredentialBinding } from './bff-session-crypto.helper';
import {
  ACCOUNT_ID,
  ORIGIN,
  TENANT_ID,
  buildApp,
  seen,
  sessionCrypto,
  sessionPolicy,
  withWorld,
} from './adr007-preprincipal-503.spec-helper';

/**
 * A refresh the provider could not answer ends in the registered 503 with no
 * Set-Cookie (so its headers equal every other 503). The cookie therefore
 * stays in the browser. This spec drives that cookie again through the real
 * guard chain, controller, lifecycle and BffSessionStore over a stateful
 * double of the session SQL (read, claim, finish, fail, revoke: the contracts
 * of supabase/migrations/20260906020000_durable_bff_sessions.sql), and proves
 * the next request is a plain 401, never a second claim, and that no
 * successor handle is ever minted from the lost one.
 */
const SESSION = '10000000-0000-4000-8000-000000000001';
const binding: BffCredentialBinding = {
  sessionId: SESSION,
  userId: ACCOUNT_ID,
  scope: 'tenant',
  tenantId: TENANT_ID,
  generation: 0,
};

type State = 'ACTIVE' | 'REFRESHING' | 'REAUTH_REQUIRED' | 'REVOKED';
interface Row {
  id: string;
  user_id: string;
  scope: string;
  tenant_id: string;
  generation: number;
  handle_hash: string;
  state: State;
  credential_envelope: string | null;
  idle_expires_at: Date;
  absolute_expires_at: Date;
  refresh_attempt: string | null;
  principal_epoch: number;
}

class SessionDb {
  row: Row;
  readonly history: string[] = [];
  readonly calls: string[] = [];
  /** Statements that fail as an unavailable database, by function name. */
  readonly failing = new Set<string>();

  constructor(digest: string) {
    const now = Date.now();
    this.row = {
      id: SESSION,
      user_id: ACCOUNT_ID,
      scope: 'tenant',
      tenant_id: TENANT_ID,
      generation: 0,
      handle_hash: digest,
      state: 'ACTIVE',
      credential_envelope: sessionCrypto.encrypt(
        { accessToken: 'old-access', refreshToken: 'old-refresh-canary' },
        binding,
      ),
      idle_expires_at: new Date(now + 600_000),
      absolute_expires_at: new Date(now + 3_600_000),
      refresh_attempt: null,
      principal_epoch: 0,
    };
    this.history.push(digest);
  }

  count(name: string): number {
    return this.calls.filter((c) => c === name).length;
  }

  /** Sessions that can still authenticate or refresh. */
  liveSuccessors(): number {
    return this.row.state === 'ACTIVE' ? 1 : 0;
  }

  query = (sql: string, values: unknown[]): Promise<unknown> => {
    const name = ['read_session', 'claim_refresh', 'finish_refresh']
      .concat(['fail_refresh', 'revoke_session'])
      .find((n) => sql.includes(`bff_${n}`));
    if (!name) return Promise.reject(new Error(`unexpected statement ${sql}`));
    this.calls.push(name);
    if (this.failing.has(name))
      return Promise.reject(new Error('connection refused'));
    const row = this.row;
    switch (name) {
      case 'read_session':
        return Promise.resolve(
          row.handle_hash === values[0] && row.state === 'ACTIVE'
            ? [{ ...row }]
            : [],
        );
      case 'claim_refresh': {
        if (row.handle_hash !== values[0] || row.state !== 'ACTIVE')
          return Promise.resolve([]);
        row.state = 'REFRESHING';
        row.refresh_attempt = values[1] as string;
        return Promise.resolve([{ ...row }]);
      }
      case 'finish_refresh': {
        const ok =
          row.state === 'REFRESHING' &&
          row.refresh_attempt === values[2] &&
          !this.history.includes(values[4] as string);
        if (ok) {
          row.state = 'ACTIVE';
          row.generation += 1;
          row.handle_hash = values[4] as string;
          row.refresh_attempt = null;
          this.history.push(values[4] as string);
        }
        return Promise.resolve([{ ok }]);
      }
      case 'fail_refresh': {
        const ok =
          row.state === 'REFRESHING' && row.refresh_attempt === values[2];
        if (ok) {
          row.state = 'REAUTH_REQUIRED';
          row.credential_envelope = null;
          row.refresh_attempt = null;
        }
        return Promise.resolve([{ ok }]);
      }
      default: {
        const ok =
          this.history.includes(values[0] as string) &&
          (row.state === 'ACTIVE' || row.state === 'REFRESHING');
        if (ok) {
          row.state = 'REVOKED';
          row.credential_envelope = null;
          row.refresh_attempt = null;
        }
        return Promise.resolve([{ ok }]);
      }
    }
  };
}

async function refreshWith(
  app: Parameters<typeof request>[0],
  handle: string,
): Promise<request.Response> {
  return await request(app)
    .post('/api/v1/auth/web-session/refresh')
    .set({
      Origin: ORIGIN,
      'Sec-Fetch-Site': 'same-origin',
      'Sec-Fetch-Mode': 'cors',
      'Sec-Fetch-Dest': 'empty',
      Cookie: `${BFF_COOKIE}=${handle}`,
      'X-BP-CSRF': sessionPolicy.csrfToken(handle),
    });
}

describe.each([
  ['the fence is written', []],
  [
    'the fence and the revoke are lost with the database',
    ['fail_refresh', 'revoke_session'],
  ],
] as const)('a refresh the provider could not answer: %s', (_name, lost) => {
  it('keeps the cookie on the 503, then the next request is a plain 401 and no second successor is ever minted', async () => {
    const created = sessionCrypto.createHandle();
    const db = new SessionDb(created.digest);
    const world = withWorld({
      store: 'real',
      providerDown: true,
      query: db.query,
    });
    const app = await buildApp(world);
    const server = app.getHttpServer() as Parameters<typeof request>[0];
    try {
      const lostRefresh = await refreshWith(server, created.handle);
      // The registered refusal, and no Set-Cookie: the cookie stays.
      expect(lostRefresh.status).toBe(503);
      expect((lostRefresh.body as { error: { code: string } }).error.code).toBe(
        'RELEASE_AUTHORITY_UNAVAILABLE',
      );
      expect(lostRefresh.headers['set-cookie']).toBeUndefined();
      expect(db.count('claim_refresh')).toBe(1);

      // From here the database misbehaves as the case says; the provider is
      // healthy again, so only the server session can stop a second claim.
      for (const name of lost) db.failing.add(name);
      world.providerDown = false;

      // Whether this 401 also carries a clearing Set-Cookie is not asserted:
      // it does not today (the denial happens before the claim), and a clear
      // on a replayed old handle would erase a concurrent winner's new cookie.
      const answers: unknown[] = [];
      for (let i = 0; i < 3; i += 1) {
        const next = await refreshWith(server, created.handle);
        expect(next.status).toBe(401);
        expect((next.body as { error: { code: string } }).error.code).not.toBe(
          'RELEASE_AUTHORITY_UNAVAILABLE',
        );
        answers.push(seen(next));
      }
      // The same plain 401 every time.
      expect(new Set(answers.map((a) => JSON.stringify(a))).size).toBe(1);
      // Never a second claim, never a finish, never a live successor.
      expect(db.count('claim_refresh')).toBe(1);
      expect(db.count('finish_refresh')).toBe(0);
      expect(db.liveSuccessors()).toBe(0);
      expect(db.row.handle_hash).toBe(created.digest);
      expect(db.row.generation).toBe(0);
    } finally {
      await app.close();
    }
  });
});
