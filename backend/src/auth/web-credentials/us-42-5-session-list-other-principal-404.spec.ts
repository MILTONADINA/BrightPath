import { ErrorCode } from '../../common/errors/error-codes';
import {
  hasWebNativeCredentialGrant,
  WEB_NATIVE_CREDENTIAL_OPERATIONS,
  WEB_NATIVE_CREDENTIAL_ROLE_GRANTS,
} from '../../common/capabilities/web-native-credentials.capabilities';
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
 * US-42.5 (BP-SESSION-LIST-AC-001): principal P has two active sessions and Q
 * has one. P cannot enumerate or revoke Q's sessions (404); a tenant actor
 * listing another principal is denied without explicit scope (no grant exists:
 * OWNER-GRANT-001 undecided), and no audit row or data leaves on denial.
 */

function seed(db: any) {
  db.state.epochs.set(P, 1);
  db.state.epochs.set(Q, 1);
  db.state.bff.push(
    bffRow({ id: 'p-portal-current', user_id: P }),
    bffRow({ id: 'q-portal', user_id: Q }),
  );
  db.state.devices.push(
    deviceRow({ id: 'p-phone', user_id: P }),
    deviceRow({ id: 'q-phone', user_id: Q }),
  );
  db.state.profiles.push(
    { id: P, tenant_id: TENANT },
    { id: Q, tenant_id: TENANT },
  );
}

describe('US-42.5 session list never exposes another principal (404)', () => {
  it("P's list holds only P's two sessions", async () => {
    const db = makeDb();
    seed(db);
    const page = await new WebNativeSessionService(db, KEY, IDLE_MS).list(
      caller(),
      'teacher',
      {},
    );
    expect(page.items.map((f) => f.ref).sort()).toEqual(
      [
        refOf(P, 'PORTAL', 'p-portal-current'),
        refOf(P, 'DEVICE', 'p-phone'),
      ].sort(),
    );
  });

  it("P revoking Q's reference (portal or device) answers 404 and changes nothing", async () => {
    const db = makeDb();
    seed(db);
    const svc = new WebNativeSessionService(db, KEY, IDLE_MS);
    for (const ref of [
      refOf(Q, 'PORTAL', 'q-portal'),
      refOf(Q, 'DEVICE', 'q-phone'),
      // Q's row id bound under P's principal still names no row of P.
      refOf(P, 'DEVICE', 'q-phone'),
      'A'.repeat(43),
      'not-a-ref',
    ]) {
      await expect(svc.revokeOne(caller(), ref)).rejects.toMatchObject({
        status: 404,
        response: { code: ErrorCode.AUTH_SESSION_REF_NOT_FOUND },
        provenNoEffect: true,
      });
    }
    expect(db.state.bff.find((r: any) => r.id === 'q-portal').state).toBe(
      'ACTIVE',
    );
    expect(
      db.state.devices.find((r: any) => r.id === 'q-phone').is_active,
    ).toBe(true);
    expect(db.state.audits).toHaveLength(0);
    expect(db.state.events).toHaveLength(0);
  });

  it('a tenant or security actor listing another principal is denied (404) without audit or data', async () => {
    const db = makeDb();
    seed(db);
    const svc = new WebNativeSessionService(db, KEY, IDLE_MS);
    for (const role of [
      'school_admin',
      'super_admin',
      'platform_admin',
      'security_officer',
    ]) {
      await expect(
        svc.list(caller(), role, {
          targetUserId: Q,
          reason: 'lost device report #12',
        }),
      ).rejects.toMatchObject({
        status: 404,
        response: { code: ErrorCode.AUTH_SESSION_REF_NOT_FOUND },
      });
    }
    // A principal in another tenant is not even resolvable.
    await expect(
      svc.list(caller({ tenantId: OTHER_TENANT }), 'school_admin', {
        targetUserId: Q,
        reason: 'x',
      }),
    ).rejects.toMatchObject({ status: 404 });
    expect(db.state.audits).toHaveLength(0);
  });

  it('the grant table is empty: no role holds the other-principal list capability', () => {
    expect(Object.keys(WEB_NATIVE_CREDENTIAL_ROLE_GRANTS)).toHaveLength(0);
    for (const role of ['super_admin', 'admin', 'platform_admin', '*']) {
      expect(
        hasWebNativeCredentialGrant(
          [role],
          WEB_NATIVE_CREDENTIAL_OPERATIONS.SESSION_LIST_OTHER_PRINCIPAL,
        ),
      ).toBe(false);
    }
  });

  it('listing myself by explicit target id is the ordinary self list', async () => {
    const db = makeDb();
    seed(db);
    const page = await new WebNativeSessionService(db, KEY, IDLE_MS).list(
      caller(),
      'teacher',
      {
        targetUserId: P,
      },
    );
    expect(page.items).toHaveLength(2);
    expect(db.state.audits).toHaveLength(0);
  });
});

describe('BP-SESSION-LIST-001 FR-011 session list privacy', () => {
  it('BP-SESSION-LIST-001 FR-011: list returns only opaque privacy-safe facts of the caller and refuses other principals with 404', async () => {
    const db = makeDb();
    seed(db);
    const svc = new WebNativeSessionService(db, KEY, IDLE_MS);
    const page = await svc.list(caller(), 'teacher', {});
    expect(page.items.map((f) => f.ref).sort()).toEqual(
      [
        refOf(P, 'PORTAL', 'p-portal-current'),
        refOf(P, 'DEVICE', 'p-phone'),
      ].sort(),
    );
    const serialized = JSON.stringify(page);
    for (const leaked of [
      'p-phone',
      'p-portal-current',
      'q-phone',
      'q-portal',
      'access_token',
      'refresh_token',
      'ciphertext',
    ]) {
      expect(serialized).not.toContain(leaked);
    }
    for (const role of ['school_admin', 'security_officer']) {
      await expect(
        svc.list(caller(), role, { targetUserId: Q, reason: 'lost device' }),
      ).rejects.toMatchObject({ status: 404 });
    }
    expect(db.state.audits).toHaveLength(0);
  });
});
