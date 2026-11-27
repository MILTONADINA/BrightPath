/* eslint-disable @typescript-eslint/no-explicit-any */
import { WebNativeCredentialsController } from '../web-native-credentials.controller';
import { sessionListEnabled } from '../web-native-credentials.helper';
import { ErrorCode } from '../../common/errors/error-codes';
import {
  WebNativeSessionService,
  type WebNativeCaller,
} from '../web-native-credentials.helper';
import { sessionRevokeRef } from './session-facts.helper';

const TENANT = '11111111-1111-4111-8111-111111111111';
const OTHER_TENANT = '22222222-2222-4222-8222-222222222222';
const P = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const Q = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const KEY = Buffer.alloc(32, 9);
const IDLE_MS = HOUR_MS();
function HOUR_MS() {
  return 3_600_000;
}

function caller(over: Partial<WebNativeCaller> = {}): WebNativeCaller {
  return {
    userId: P,
    tenantId: TENANT,
    role: 'teacher',
    sessionId: 'p-portal-current',
    generation: 0,
    handleDigest: 'digest',
    providerSessionId: 'tok-p-provider-current',
    ...over,
  };
}
const refOf = (principal: string, surface: 'PORTAL' | 'DEVICE', id: string) =>
  sessionRevokeRef(KEY, principal, surface, id);

// ---- in-memory Prisma double (service_role semantics: no RLS) ----
type BffRow = {
  id: string;
  user_id: string;
  scope: 'tenant' | 'identity';
  tenant_id: string | null;
  principal_epoch: number;
  state: string;
  generation: number;
  created_at: Date;
  idle_expires_at: Date;
  absolute_expires_at: Date;
};
type DeviceRow = {
  id: string;
  user_id: string;
  tenant_id: string | null;
  session_token: string;
  user_agent: string | null;
  started_at: Date | null;
  last_active_at: Date | null;
  is_active: boolean | null;
  ended_at: Date | null;
  expires_at: Date;
  updated_at: Date | null;
};
type SqlLike = { sql: string; values: unknown[] };

function makeDb(opts: { installed?: boolean } = {}) {
  const s = {
    epochs: new Map<string, number>(),
    bff: [] as BffRow[],
    devices: [] as DeviceRow[],
    profiles: [] as Array<{ id: string; tenant_id: string }>,
    audits: [] as Array<Record<string, unknown>>,
    events: [] as Array<{
      user_id: string;
      session_id: string | null;
      kind: string;
    }>,
  };
  const installed = opts.installed ?? true;
  const matchDevice = (row: DeviceRow, where: Record<string, any>) =>
    Object.entries(where).every(([k, v]) => {
      if (k === 'NOT')
        return !String(row.session_token).startsWith(
          v.session_token.startsWith,
        );
      if (k === 'session_token' && v && typeof v === 'object')
        return row.session_token !== v.not;
      return (row as any)[k] === v;
    });
  const db: any = {
    state: s,
    bff_session_principals: {
      findUnique: async ({ where }: any) =>
        s.epochs.has(where.user_id)
          ? { epoch: s.epochs.get(where.user_id) }
          : null,
    },
    bff_sessions: {
      findMany: async ({ where, take }: any) =>
        s.bff
          .filter((r) => r.user_id === where.user_id)
          .filter(
            (r) =>
              (r.scope === 'tenant' && r.tenant_id === where.OR[0].tenant_id) ||
              r.scope === 'identity',
          )
          .filter((r) => !where.state || where.state.in.includes(r.state))
          .filter(
            (r) =>
              where.principal_epoch === undefined ||
              r.principal_epoch === where.principal_epoch,
          )
          .filter(
            (r) =>
              !where.idle_expires_at ||
              r.idle_expires_at > where.idle_expires_at.gt,
          )
          .filter(
            (r) =>
              !where.absolute_expires_at ||
              r.absolute_expires_at > where.absolute_expires_at.gt,
          )
          .sort((a, b) => b.created_at.getTime() - a.created_at.getTime())
          .slice(0, take)
          .map((r) => ({ ...r })),
    },
    user_sessions: {
      findMany: async ({ where, take }: any) =>
        s.devices
          .filter((r) => matchDevice(r, where))
          .slice(0, take)
          .map((r) => ({ ...r })),
      updateMany: async ({ where, data }: any) => {
        const hit = s.devices.filter((r) => matchDevice(r, where));
        hit.forEach((r) => Object.assign(r, data));
        return { count: hit.length };
      },
      create: async ({ data }: any) => {
        s.devices.push({
          id: `cut-${s.devices.length}`,
          user_agent: null,
          started_at: null,
          last_active_at: null,
          ...data,
        });
        return data;
      },
    },
    profiles: {
      findFirst: async ({ where }: any) =>
        s.profiles.find(
          (p) => p.id === where.id && p.tenant_id === where.tenant_id,
        ) ?? null,
    },
    audit_logs: {
      create: async ({ data }: any) => {
        s.audits.push(data);
        return data;
      },
    },
    $queryRaw: async (sql: SqlLike) => {
      if (/to_regclass|to_regprocedure/.test(sql.sql)) return [{ installed }];
      if (sql.sql.includes('bff_revoke_all')) {
        const user = sql.values[0] as string;
        if (!s.epochs.has(user)) return [];
        const epoch = (s.epochs.get(user) ?? 0) + 1;
        s.epochs.set(user, epoch);
        s.bff
          .filter(
            (r) =>
              r.user_id === user && ['ACTIVE', 'REFRESHING'].includes(r.state),
          )
          .forEach((r) => (r.state = 'REVOKED'));
        s.events.push({ user_id: user, session_id: null, kind: 'ALL_REVOKED' });
        return [{ epoch }];
      }
      if (sql.sql.includes('FOR UPDATE'))
        return [{ epoch: s.epochs.get(sql.values[0] as string) ?? 0 }];
      return [];
    },
    $executeRaw: async (sql: SqlLike) => {
      if (sql.sql.includes('pg_advisory_xact_lock')) return 0;
      const byId = sql.sql.includes('WHERE id =');
      const [a, b, c] = sql.values as string[];
      const hit = s.bff.filter(
        (r) =>
          (byId ? r.id === a && r.user_id === b : r.user_id === a) &&
          ['ACTIVE', 'REFRESHING'].includes(r.state) &&
          ((r.scope === 'tenant' && r.tenant_id === (byId ? c : b)) ||
            r.scope === 'identity'),
      );
      hit.forEach((r) => {
        r.state = 'REVOKED';
        s.events.push({
          user_id: r.user_id,
          session_id: r.id,
          kind: 'REVOKED',
        });
      });
      return hit.length;
    },
    $transaction: async (fn: (tx: unknown) => Promise<unknown>) => {
      const snapshot = JSON.stringify({ ...s, epochs: [...s.epochs] });
      try {
        return await fn(db);
      } catch (error) {
        const back = JSON.parse(snapshot, (k, v) =>
          typeof v === 'string' && /^\d{4}-\d\d-\d\dT/.test(v)
            ? new Date(v)
            : v,
        );
        s.epochs = new Map(back.epochs);
        s.bff.splice(0, s.bff.length, ...back.bff);
        s.devices.splice(0, s.devices.length, ...back.devices);
        s.audits.splice(0, s.audits.length, ...back.audits);
        s.events.splice(0, s.events.length, ...back.events);
        throw error;
      }
    },
  };
  return db;
}

/** bff_finish_refresh semantics: same lock, needs REFRESHING and the current epoch. */
function finishRefresh(db: any, sessionId: string): boolean {
  const row = db.state.bff.find((r: BffRow) => r.id === sessionId);
  if (
    !row ||
    row.state !== 'REFRESHING' ||
    row.principal_epoch !== db.state.epochs.get(row.user_id)
  )
    return false;
  row.state = 'ACTIVE';
  row.generation += 1;
  return true;
}

const HOUR = 3_600_000;
const NOW = Date.now();
function bffRow(
  over: Partial<BffRow> & Pick<BffRow, 'id' | 'user_id'>,
): BffRow {
  return {
    scope: 'tenant',
    tenant_id: TENANT,
    principal_epoch: 1,
    state: 'ACTIVE',
    generation: 0,
    created_at: new Date(NOW - 2 * HOUR),
    idle_expires_at: new Date(NOW + HOUR),
    absolute_expires_at: new Date(NOW + 8 * HOUR),
    ...over,
  };
}
function deviceRow(
  over: Partial<DeviceRow> & Pick<DeviceRow, 'id' | 'user_id'>,
): DeviceRow {
  return {
    tenant_id: TENANT,
    session_token: `tok-${over.id}`,
    user_agent: 'Dart/3.5 (dart:io) Android 13 SM-A045F',
    started_at: new Date(NOW - 5 * HOUR),
    last_active_at: new Date(NOW - HOUR),
    is_active: true,
    ended_at: null,
    expires_at: new Date(NOW + HOUR),
    updated_at: null,
    ...over,
  };
}
// ---- end double ----

/**
 * FR-011 (BP-SESSION-LIST-001, BP-SESSION-LIST-AC-001): the session list route
 * returns privacy-safe SessionFact objects only, for the caller's own portal
 * and device sessions, keyset-paginated (default 25, at most 100), and is
 * disabled in FIRST_SCHOOL_PORTAL_V1 unless BFF_SESSION_LIST_ENABLED=true.
 */
jest.mock('../web-ceremonies/ceremony-context.helper', () => ({
  resolveCeremonyContext: jest.fn(async () => ({
    // Literals only: the factory runs before module constants initialise.
    userId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    tenantId: '11111111-1111-4111-8111-111111111111',
    role: 'teacher',
    sessionId: 'p-portal-current',
    generation: 0,
    handleDigest: 'digest',
  })),
}));

function seed(db: any) {
  db.state.epochs.set(P, 1);
  db.state.epochs.set(Q, 1);
  db.state.bff.push(
    bffRow({
      id: 'p-portal-current',
      user_id: P,
      created_at: new Date(NOW - 1 * HOUR),
    }),
    bffRow({
      id: 'p-portal-other',
      user_id: P,
      created_at: new Date(NOW - 3 * HOUR),
    }),
    bffRow({ id: 'p-portal-revoked', user_id: P, state: 'REVOKED' }),
    bffRow({ id: 'p-portal-stale-epoch', user_id: P, principal_epoch: 0 }),
    bffRow({
      id: 'p-portal-other-tenant',
      user_id: P,
      tenant_id: OTHER_TENANT,
    }),
    bffRow({ id: 'q-portal', user_id: Q }),
  );
  db.state.devices.push(
    deviceRow({ id: 'p-phone', user_id: P, ip_address: '203.0.113.7' } as any),
    deviceRow({
      id: 'p-provider-current',
      user_id: P,
      session_token: 'tok-p-provider-current',
    }),
    deviceRow({
      id: 'p-ended',
      user_id: P,
      is_active: false,
      ended_at: new Date(NOW - HOUR),
    }),
    deviceRow({
      id: 'p-other-tenant-phone',
      user_id: P,
      tenant_id: OTHER_TENANT,
    }),
    deviceRow({
      id: 'p-cutoff',
      user_id: P,
      session_token: '__brightpath_revoke_all__:x',
    }),
    deviceRow({ id: 'q-phone', user_id: Q }),
  );
}

describe('FR-011 session list route', () => {
  it('lists only live own-scope sessions as SessionFact objects', async () => {
    const db = makeDb();
    seed(db);
    const page = await new WebNativeSessionService(db, KEY, IDLE_MS).list(
      caller(),
      'teacher',
      {},
    );
    const refs = page.items.map((f) => f.ref);
    expect(refs).toEqual([
      refOf(P, 'PORTAL', 'p-portal-current'),
      refOf(P, 'PORTAL', 'p-portal-other'),
      refOf(P, 'DEVICE', 'p-phone'),
    ]);
    for (const fact of page.items) {
      expect(Object.keys(fact).sort()).toEqual([
        'current',
        'deviceClass',
        'lastActiveHour',
        'ref',
        'startedHour',
        'surface',
      ]);
    }
    expect(page.items.map((f) => f.current)).toEqual([true, false, false]);
    expect(page.items[2].deviceClass).toBe('MOBILE');
    const body = JSON.stringify(page);
    for (const leak of [
      'p-portal',
      'p-phone',
      'q-portal',
      'q-phone',
      'tok-p',
      '203.0.113.7',
      'SM-A045F',
      'Dart/3.5',
      TENANT,
    ]) {
      expect(body).not.toContain(leak);
    }
    expect(page.next_cursor).toBeNull();
  });

  it('pages with an opaque keyset cursor: default 25, at most 100', async () => {
    const db = makeDb();
    db.state.epochs.set(P, 1);
    for (let i = 0; i < 130; i += 1) {
      db.state.devices.push(
        deviceRow({
          id: `d-${String(i).padStart(3, '0')}`,
          user_id: P,
          started_at: new Date(NOW - i * 60_000),
        }),
      );
    }
    const svc = new WebNativeSessionService(db, KEY, IDLE_MS);
    const first = await svc.list(
      caller({ providerSessionId: null }),
      'teacher',
      {},
    );
    expect(first.items).toHaveLength(25);
    expect(first.next_cursor).toMatch(/^v1\.[A-Za-z0-9_-]{43}$/);
    const second = await svc.list(
      caller({ providerSessionId: null }),
      'teacher',
      {
        cursor: first.next_cursor as string,
        limit: 500,
      },
    );
    expect(second.items).toHaveLength(100);
    expect(second.items[0].ref).toBe(refOf(P, 'DEVICE', 'd-025'));
    const third = await svc.list(
      caller({ providerSessionId: null }),
      'teacher',
      {
        cursor: second.next_cursor as string,
        limit: 100,
      },
    );
    expect(third.items).toHaveLength(5);
    expect(third.next_cursor).toBeNull();
    await expect(
      svc.list(caller(), 'teacher', { cursor: `v1.${'A'.repeat(43)}` }),
    ).rejects.toMatchObject({
      response: { code: ErrorCode.AUTH_SESSION_CURSOR_INVALID },
    });
  });

  it('answers the registered disabled-operation response unless the switch is exactly true', async () => {
    expect(sessionListEnabled({})).toBe(false);
    expect(sessionListEnabled({ BFF_SESSION_LIST_ENABLED: 'TRUE' })).toBe(
      false,
    );
    expect(sessionListEnabled({ BFF_SESSION_LIST_ENABLED: 'true' })).toBe(true);
    const sessions = { list: jest.fn() };
    const controller = new WebNativeCredentialsController({
      listEnabled: false,
      sessions,
      policy: {},
      context: {},
    } as any);
    await expect(
      controller.list({}, {} as any, { set: jest.fn() } as any),
    ).rejects.toMatchObject({
      response: { code: ErrorCode.RELEASE_OPERATION_DISABLED },
      status: 404,
    });
    expect(sessions.list).not.toHaveBeenCalled();
  });

  it('with the switch on, the route returns the page with private headers', async () => {
    const db = makeDb();
    seed(db);
    const controller = new WebNativeCredentialsController({
      listEnabled: true,
      sessions: new WebNativeSessionService(db, KEY, IDLE_MS),
      policy: {},
      context: {},
    } as any);
    const res = { set: jest.fn() };
    const page = await controller.list(
      { limit: 2 },
      { user: { sessionId: 'tok-p-provider-current' } } as any,
      res as any,
    );
    expect(page.items).toHaveLength(2);
    expect(page.next_cursor).not.toBeNull();
    expect(res.set).toHaveBeenCalled();
  });

  it('an identity-scope (pre-tenant) session cannot list', async () => {
    const svc = new WebNativeSessionService(makeDb(), KEY, IDLE_MS);
    await expect(
      svc.list(caller({ tenantId: null }), 'teacher', {}),
    ).rejects.toMatchObject({
      response: { code: ErrorCode.AUTH_SESSION_SCOPE_REQUIRED },
    });
  });
});
