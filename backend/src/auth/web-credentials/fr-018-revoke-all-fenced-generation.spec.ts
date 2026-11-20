import { Reflector } from '@nestjs/core';
import { ErrorCode } from '../../common/errors/error-codes';
import { SKIP_IDEMPOTENCY_KEY } from '../../common/skip-idempotency.decorator';
import { BFF_ROUTE_MODE_KEY } from '../bff-route-mode.decorator';
import { WebNativeCredentialsController } from '../web-native-credentials.controller';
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
 * FR-018 (BP-SESSION-REVOKE-001; BP-BLUEPRINT-0154-R01-AC-001,
 * BP-BLUEPRINT-0381-R03-AC-001): revoke-all increments the principal epoch and
 * revokes with a fenced generation, so a refresh racing on another instance
 * loses; device sessions of the tenant are ended; the cookie is cleared; the
 * route requires the Idempotency-Key header plus intent_id and is NOT exempt
 * from the shared IdempotencyInterceptor (replay returns the first outcome).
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
    bffRow({ id: 'p-portal-current', user_id: P }),
    bffRow({ id: 'p-portal-refreshing', user_id: P, state: 'REFRESHING' }),
    bffRow({
      id: 'p-portal-identity',
      user_id: P,
      scope: 'identity',
      tenant_id: null,
    }),
    bffRow({ id: 'q-portal', user_id: Q }),
  );
  db.state.devices.push(
    deviceRow({ id: 'p-phone', user_id: P }),
    deviceRow({
      id: 'p-other-tenant-phone',
      user_id: P,
      tenant_id: OTHER_TENANT,
    }),
    deviceRow({ id: 'q-phone', user_id: Q }),
  );
}

describe('FR-018 revoke-all uses a fenced generation', () => {
  it('bumps the epoch, revokes every portal session of P and the refresh racing it loses', async () => {
    const db = makeDb();
    seed(db);
    const outcome = await new WebNativeSessionService(
      db,
      KEY,
      IDLE_MS,
    ).revokeAll(caller());
    expect(outcome).toEqual({ status: 'REVOKED', current_included: true });
    expect(db.state.epochs.get(P)).toBe(2);
    const p = db.state.bff.filter((r: any) => r.user_id === P);
    expect(p.every((r: any) => r.state === 'REVOKED')).toBe(true);
    // The claim taken before revocation cannot finish: state and epoch fence it.
    expect(finishRefresh(db, 'p-portal-refreshing')).toBe(false);
    expect(db.state.bff.find((r: any) => r.id === 'q-portal').state).toBe(
      'ACTIVE',
    );
    expect(db.state.epochs.get(Q)).toBe(1);
  });

  it('ends the tenant device sessions, writes the tenant cutoff and one audit row; other principals untouched', async () => {
    const db = makeDb();
    seed(db);
    await new WebNativeSessionService(db, KEY, IDLE_MS).revokeAll(caller());
    const byId = (id: string) => db.state.devices.find((r: any) => r.id === id);
    expect(byId('p-phone').is_active).toBe(false);
    expect(byId('p-phone').ended_at).toBeInstanceOf(Date);
    expect(byId('p-other-tenant-phone').is_active).toBe(true);
    expect(byId('q-phone').is_active).toBe(true);
    expect(
      db.state.devices.some(
        (r: any) =>
          r.user_id === P &&
          r.session_token === `__brightpath_revoke_all__:${TENANT}`,
      ),
    ).toBe(true);
    expect(db.state.audits).toEqual([
      expect.objectContaining({
        tenant_id: TENANT,
        user_id: P,
        action: 'SESSION_REVOKE_ALL',
      }),
    ]);
  });

  it('when BFF storage is not installed nothing commits and the answer is 503', async () => {
    const db = makeDb({ installed: false });
    seed(db);
    await expect(
      new WebNativeSessionService(db, KEY, IDLE_MS).revokeAll(caller()),
    ).rejects.toMatchObject({
      status: 503,
      response: { code: ErrorCode.AUTH_SESSION_REVOCATION_UNAVAILABLE },
    });
    expect(
      db.state.devices.find((r: any) => r.id === 'p-phone').is_active,
    ).toBe(true);
    expect(db.state.audits).toHaveLength(0);
    expect(db.state.epochs.get(P)).toBe(1);
  });

  it('a second revoke-all after success stays terminal (no live session is resurrected)', async () => {
    const db = makeDb();
    seed(db);
    const svc = new WebNativeSessionService(db, KEY, IDLE_MS);
    await svc.revokeAll(caller());
    await svc.revokeAll(caller());
    expect(
      db.state.bff
        .filter((r: any) => r.user_id === P)
        .every((r: any) => r.state === 'REVOKED'),
    ).toBe(true);
  });

  it('the route clears the cookie, requires Idempotency-Key and stays under the shared interceptor', async () => {
    const reflector = new Reflector();
    const handler = WebNativeCredentialsController.prototype.revokeAll;
    expect(reflector.get(BFF_ROUTE_MODE_KEY, handler)).toBe('principal');
    expect(
      reflector.getAllAndOverride(SKIP_IDEMPOTENCY_KEY, [
        handler,
        WebNativeCredentialsController,
      ]),
    ).toBeUndefined();

    const revokeAll = jest.fn(async () => ({
      status: 'REVOKED',
      current_included: true,
    }));
    const controller = new WebNativeCredentialsController({
      listEnabled: false, // revoke-all is enabled under BFF_WEB_SESSION_ENABLED alone
      sessions: { revokeAll },
      policy: { clearCookie: () => '__Host-bp_session=; Max-Age=0' },
      context: {},
    } as any);
    const res = { set: jest.fn(), setHeader: jest.fn() };
    const intent = { intent_id: '9b2f6c1e-3d4a-4b5c-8d6e-7f8091a2b3c4' };
    await expect(
      controller.revokeAll(intent, { headers: {} } as any, res as any),
    ).rejects.toMatchObject({
      status: 400,
      response: { code: ErrorCode.AUTH_SESSION_INTENT_REQUIRED },
      provenNoEffect: true,
    });
    expect(revokeAll).not.toHaveBeenCalled();
    const out = await controller.revokeAll(
      intent,
      { headers: { 'idempotency-key': 'revoke-all-0001' }, user: {} } as any,
      res as any,
    );
    expect(out).toEqual({ status: 'REVOKED', current_included: true });
    expect(res.setHeader).toHaveBeenCalledWith(
      'Set-Cookie',
      '__Host-bp_session=; Max-Age=0',
    );
  });
});

describe('BP-SESSION-REVOKE-001 FR-018 revoking the exact browser session', () => {
  it('BP-SESSION-REVOKE-001 FR-018: revoke clears the cookie, fences the racing refresh, leaves other principals current and stays terminal on replay', async () => {
    const db = makeDb();
    seed(db);
    const svc = new WebNativeSessionService(db, KEY, IDLE_MS);
    const outcome = await svc.revokeAll(caller());
    expect(outcome).toEqual({ status: 'REVOKED', current_included: true });
    expect(
      db.state.bff
        .filter((r: any) => r.user_id === P)
        .every((r: any) => r.state === 'REVOKED'),
    ).toBe(true);
    expect(finishRefresh(db, 'p-portal-refreshing')).toBe(false);
    expect(db.state.bff.find((r: any) => r.id === 'q-portal').state).toBe(
      'ACTIVE',
    );
    expect(
      db.state.devices.find((r: any) => r.id === 'q-phone').is_active,
    ).toBe(true);
    // response loss: replay reconciles to the same terminal state
    await svc.revokeAll(caller());
    expect(
      db.state.bff
        .filter((r: any) => r.user_id === P)
        .every((r: any) => r.state === 'REVOKED'),
    ).toBe(true);

    const revokeAll = jest.fn(async () => ({
      status: 'REVOKED',
      current_included: true,
    }));
    const controller = new WebNativeCredentialsController({
      listEnabled: false,
      sessions: { revokeAll },
      policy: { clearCookie: () => '__Host-bp_session=; Max-Age=0' },
      context: {},
    } as any);
    const res = { set: jest.fn(), setHeader: jest.fn() };
    await controller.revokeAll(
      { intent_id: '9b2f6c1e-3d4a-4b5c-8d6e-7f8091a2b3c4' },
      { headers: { 'idempotency-key': 'revoke-all-0001' }, user: {} } as any,
      res as any,
    );
    expect(res.setHeader).toHaveBeenCalledWith(
      'Set-Cookie',
      '__Host-bp_session=; Max-Age=0',
    );
  });
});
