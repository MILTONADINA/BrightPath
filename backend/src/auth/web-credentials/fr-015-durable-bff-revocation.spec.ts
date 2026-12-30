import {
  Logger,
  UnauthorizedException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { Reflector } from '@nestjs/core';
import { Prisma } from '@prisma/client';
import { randomBytes } from 'node:crypto';
import {
  BffSessionCrypto,
  type BffCredentialBinding,
} from '../bff-session-crypto.helper';
import { BffSessionStore } from '../bff-session.store';
import { BffSessionAuthenticator } from '../bff-session-authenticator';
import { SupabaseStrategy } from '../supabase.strategy';
import { SupabaseGuard } from '../supabase.guard';
import { RolesGuard } from '../roles.guard';
import { ROLES_KEY } from '../roles.decorator';
import { APP_ROLES } from '../app-roles';
import {
  ALL_SESSIONS_REVOKED_TOKEN,
  allSessionsRevokedToken,
  isSessionRevoked,
  revokeAllUserSessions,
} from '../session-tracking.helper';
import { assertBearerSessionLiveBeforeScope } from './bearer-pre-scope-revocation.helper';
import {
  BffRevocationError,
  revokeAllBffSessionsInTransaction,
  revokeBffSessionsForScope,
  revokeTenantBffSessionsInTransaction,
} from './bff-revocation.helper';
import {
  BffSessionPolicyDriftError,
  OPS_KEYS_001_SESSION_POLICY,
  assertBffSessionPolicy,
  compareBffSessionPolicy,
  isPastSessionBoundary,
  type BffApprovedSessionPolicy,
} from './bff-session-policy';
import {
  buildRequestAuthorizationSnapshot,
  principalLivenessFailure,
} from '../request-authorization-snapshot.helper';
import { authorizeRoleRows } from '../authorization-snapshot.helper';
import { WebNativeSessionService } from '../web-native-credentials.helper';
import { EventsController } from '../../events/events.controller';
import { NotificationBroadcastController } from '../../notifications/notification-broadcast.controller';
import { SyncController } from '../../sync/sync.controller';
import { TypedOperationIntakeController } from '../../sync/typed-operation-intake.controller';

const USER = '11111111-1111-4111-8111-111111111111';
const OTHER_USER = '22222222-2222-4222-8222-222222222222';
const TENANT = '44444444-4444-4444-8444-444444444444';
const OTHER_TENANT = '55555555-5555-4555-8555-555555555555';
const DEVICE_TOKEN = 'device-session-token-fr-015';
const DEVICE_TOKEN_2 = 'device-session-token-fr-015-b';
const sqlText = (call: unknown[]) => (call[0] as Prisma.Sql).sql;
const REF_KEY = Buffer.alloc(32, 7);
const IDLE_MS = 3_600_000;

describe('FR-015 revocation is a durable backend transition, never a cache flag', () => {
  it('revoke-all runs the durable bff_revoke_all routine (epoch bump) after probing it', async () => {
    const tx = {
      $queryRaw: jest
        .fn()
        .mockResolvedValueOnce([{ installed: true }])
        .mockResolvedValueOnce([{ epoch: 4 }]),
    };
    await expect(
      revokeAllBffSessionsInTransaction(tx as never, USER),
    ).resolves.toBe('REVOKED');
    expect(sqlText(tx.$queryRaw.mock.calls[0])).toContain(
      "to_regprocedure('public.bff_revoke_all(uuid)')",
    );
    expect(sqlText(tx.$queryRaw.mock.calls[1])).toContain(
      'public.bff_revoke_all(',
    );
    expect((tx.$queryRaw.mock.calls[1][0] as Prisma.Sql).values).toEqual([
      USER,
    ]);
  });

  it('a revocation that did not acknowledge an epoch throws so the caller rolls back', async () => {
    // An EMPTY result is not a lost acknowledgement since beba6a996: the
    // routine is driven from bff_session_principals, so no row means the
    // principal never began a BFF login (NO_SESSIONS, asserted below).
    for (const bad of [
      [{ epoch: 0 }],
      [{ epoch: 1 }, { epoch: 2 }],
      [{ epoch: 'x' }],
    ]) {
      const tx = {
        $queryRaw: jest
          .fn()
          .mockResolvedValueOnce([{ installed: true }])
          .mockResolvedValueOnce(bad),
      };
      await expect(
        revokeAllBffSessionsInTransaction(tx as never, USER),
      ).rejects.toBeInstanceOf(BffRevocationError);
    }
  });

  it('a principal that never began a BFF login has no sessions and gets no principal row', async () => {
    const tx = {
      $queryRaw: jest
        .fn()
        .mockResolvedValueOnce([{ installed: true }])
        .mockResolvedValueOnce([]),
    };
    await expect(
      revokeAllBffSessionsInTransaction(tx as never, USER),
    ).resolves.toBe('NO_SESSIONS');
    expect(sqlText(tx.$queryRaw.mock.calls[1])).toContain(
      'FROM public.bff_session_principals p',
    );
  });

  it('a database without the BFF schema reports NOT_INSTALLED and runs no routine', async () => {
    const tx = {
      $queryRaw: jest.fn().mockResolvedValueOnce([{ installed: false }]),
    };
    await expect(
      revokeAllBffSessionsInTransaction(tx as never, USER),
    ).resolves.toBe('NOT_INSTALLED');
    expect(tx.$queryRaw).toHaveBeenCalledTimes(1);
  });

  it('tenant-scoped revocation is terminal, erases ciphertext and spares other tenants', async () => {
    const tx = {
      $queryRaw: jest.fn().mockResolvedValueOnce([{ installed: true }]),
      $executeRaw: jest.fn().mockResolvedValue(2),
    };
    await expect(
      revokeTenantBffSessionsInTransaction(tx as never, USER, TENANT),
    ).resolves.toBe('REVOKED');
    const statement = tx.$executeRaw.mock.calls[0][0] as Prisma.Sql;
    expect(statement.sql).toContain("state = 'REVOKED'");
    expect(statement.sql).toContain('credential_envelope = NULL');
    expect(statement.sql).toContain("scope = 'tenant' AND tenant_id =");
    expect(statement.sql).toContain("'REVOKED' FROM revoked");
    expect(statement.values).toEqual([USER, TENANT]);
  });

  it('the scope hook picks identity-wide or tenant revocation and needs raw access', async () => {
    await expect(revokeBffSessionsForScope({}, USER)).resolves.toBe(
      'NOT_INSTALLED',
    );
    const tx = {
      $queryRaw: jest
        .fn()
        .mockResolvedValueOnce([{ installed: true }])
        .mockResolvedValueOnce([{ epoch: 1 }]),
      $executeRaw: jest.fn(),
    };
    await expect(revokeBffSessionsForScope(tx as never, USER)).resolves.toBe(
      'REVOKED',
    );
    expect(tx.$executeRaw).not.toHaveBeenCalled();
  });
});

type SessionState = 'ACTIVE' | 'REFRESHING' | 'REAUTH_REQUIRED' | 'REVOKED';

interface BffRow {
  id: string;
  user_id: string;
  scope: 'identity' | 'tenant';
  tenant_id: string | null;
  principal_epoch: number;
  handle_hash: string;
  credential_envelope: string | null;
  generation: number;
  state: SessionState;
  refresh_attempt: string | null;
  refresh_deadline: Date | null;
  idle_expires_at: Date;
  absolute_expires_at: Date;
  terminal_at: Date | null;
  created_at: Date;
}

interface DeviceRow {
  id: string;
  user_id: string;
  tenant_id: string | null;
  session_token: string;
  is_active: boolean | null;
  ended_at: Date | null;
  expires_at: Date;
  user_agent: string | null;
  updated_at: Date | null;
}

interface AttemptRow {
  user_id: string;
  epoch: number;
  expires_at: Date;
  consumed: boolean;
}

/** PRIVATE backend row copy (INV-CONTRACT-012). */
interface SqlQuery {
  sql: string;
  values: unknown[];
}

/**
 * One durable PostgreSQL store emulated at the SQL-function contract of
 * supabase/migrations/20260906020000_durable_bff_sessions.sql (PGlite cannot
 * load under jest; the real-SQL proof belongs to the host gate that owns the
 * disposable database). Two store/authenticator objects are pointed at this
 * one state, so nothing they honour can come from process memory: every read
 * re-executes the documented statement.
 */
class DurableDb {
  readonly epochs = new Map<string, number>();
  readonly rows: BffRow[] = [];
  readonly history = new Map<string, string>();
  readonly attempts = new Map<string, AttemptRow>();
  readonly events: Array<{
    user_id: string;
    session_id: string | null;
    kind: string;
  }> = [];
  readonly devices: DeviceRow[] = [];
  readonly audits: Array<Record<string, unknown>> = [];
  readonly statements: SqlQuery[] = [];
  /** Inject one failed statement whose text matches (fault, not a fixture). */
  failWhen: ((sql: string) => boolean) | null = null;

  readonly audit_logs = {
    create: async ({ data }: { data: Record<string, unknown> }) => {
      this.audits.push(data);
      return data;
    },
  };

  readonly bff_session_principals = {
    findUnique: async ({ where }: { where: { user_id: string } }) =>
      this.epochs.has(where.user_id)
        ? { epoch: this.epochs.get(where.user_id) }
        : null,
  };

  readonly user_sessions = {
    findMany: async ({
      where,
    }: {
      where: {
        user_id: string;
        OR?: Array<{ session_token?: string | { in: string[] } }>;
      };
    }) => {
      const match = (row: DeviceRow): boolean => {
        if (row.user_id !== where.user_id) return false;
        if (!where.OR) return true;
        return where.OR.some((clause) => {
          const token = clause.session_token;
          if (typeof token === 'string') return row.session_token === token;
          return token.in.includes(row.session_token);
        });
      };
      return this.devices.filter(match).map((row) => ({
        session_token: row.session_token,
        is_active: row.is_active,
        ended_at: row.ended_at,
      }));
    },
    updateMany: async ({
      where,
      data,
    }: {
      where: {
        user_id?: string;
        tenant_id?: string;
        id?: string;
        session_token?: string | { not: string };
        is_active?: boolean;
      };
      data: Partial<DeviceRow>;
    }) => {
      const match = (row: DeviceRow): boolean =>
        (where.user_id === undefined || row.user_id === where.user_id) &&
        (where.tenant_id === undefined || row.tenant_id === where.tenant_id) &&
        (where.id === undefined || row.id === where.id) &&
        (where.session_token === undefined ||
          (typeof where.session_token === 'string'
            ? row.session_token === where.session_token
            : row.session_token !== where.session_token.not)) &&
        (where.is_active === undefined || row.is_active === where.is_active);
      const hit = this.devices.filter(match);
      for (const row of hit) Object.assign(row, data);
      return { count: hit.length };
    },
    create: async ({ data }: { data: Partial<DeviceRow> }) => {
      const row: DeviceRow = {
        id: `device-${this.devices.length}`,
        user_id: data.user_id ?? '',
        tenant_id: data.tenant_id ?? null,
        session_token: data.session_token ?? '',
        is_active: data.is_active ?? true,
        ended_at: data.ended_at ?? null,
        expires_at: data.expires_at ?? new Date(0),
        user_agent: data.user_agent ?? null,
        updated_at: data.updated_at ?? null,
      };
      this.devices.push(row);
      return row;
    },
  };

  readonly $queryRaw = jest.fn(async (query: Prisma.Sql) => {
    this.statements.push({ sql: query.sql, values: query.values });
    if (this.failWhen?.(query.sql)) {
      this.failWhen = null;
      throw new Error('fixture storage outage detail');
    }
    return this.exec({ sql: query.sql, values: query.values });
  });

  readonly $executeRaw = jest.fn(async (query: Prisma.Sql) => {
    this.statements.push({ sql: query.sql, values: query.values });
    return this.execWrite({ sql: query.sql, values: query.values });
  });

  readonly $transaction = async <T>(fn: (tx: unknown) => Promise<T>) => {
    const before = this.snapshot();
    try {
      return await fn(this);
    } catch (error) {
      this.restore(before);
      throw error;
    }
  };

  private snapshot(): string {
    return JSON.stringify({
      epochs: [...this.epochs],
      rows: this.rows,
      history: [...this.history],
      attempts: [...this.attempts],
      events: this.events,
      devices: this.devices,
      audits: this.audits,
    });
  }

  private restore(serialized: string): void {
    const state = JSON.parse(serialized, (key, value: unknown) => {
      if (typeof value !== 'string' || key === '') return value;
      return /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(value)
        ? new Date(value)
        : value;
    }) as {
      epochs: Array<[string, number]>;
      rows: BffRow[];
      history: Array<[string, string]>;
      attempts: Array<[string, AttemptRow]>;
      events: DurableDb['events'];
      devices: DeviceRow[];
      audits: Array<Record<string, unknown>>;
    };
    this.epochs.clear();
    for (const [user, epoch] of state.epochs) this.epochs.set(user, epoch);
    this.rows.splice(0, this.rows.length, ...state.rows);
    this.history.clear();
    for (const [hash, id] of state.history) this.history.set(hash, id);
    this.attempts.clear();
    for (const [attempt, row] of state.attempts) {
      this.attempts.set(attempt, row);
    }
    this.events.splice(0, this.events.length, ...state.events);
    this.devices.splice(0, this.devices.length, ...state.devices);
    this.audits.splice(0, this.audits.length, ...state.audits);
  }

  seedDevice(token = DEVICE_TOKEN, userId = USER, tenantId = TENANT): void {
    this.devices.push({
      id: `device-${this.devices.length}`,
      user_id: userId,
      tenant_id: tenantId,
      session_token: token,
      is_active: true,
      ended_at: null,
      expires_at: new Date(Date.now() + 3_600_000),
      user_agent: 'Android 13 SM-A045F',
      updated_at: null,
    });
  }

  private epochOf(userId: string): number {
    return this.epochs.get(userId) ?? 0;
  }

  private revokeAllRows(userId: string): void {
    for (const row of this.rows) {
      if (
        row.user_id === userId &&
        (row.state === 'ACTIVE' || row.state === 'REFRESHING')
      ) {
        row.state = 'REVOKED';
        row.credential_envelope = null;
        row.refresh_attempt = null;
        row.refresh_deadline = null;
        row.terminal_at = new Date();
      }
    }
  }

  private exec(query: SqlQuery): unknown {
    const { sql, values } = query;
    if (sql.includes('to_regprocedure') || sql.includes('to_regclass')) {
      return [{ installed: true }];
    }
    if (sql.includes('pg_advisory_xact_lock')) return [];
    if (sql.includes('bff_begin_login')) {
      const [userId, attempt, expires] = values as [string, string, Date];
      if (!this.epochs.has(userId)) this.epochs.set(userId, 0);
      const epoch = this.epochOf(userId);
      this.attempts.set(attempt, {
        user_id: userId,
        epoch,
        expires_at: expires,
        consumed: false,
      });
      return [{ epoch }];
    }
    if (sql.includes('bff_create_session')) {
      const [
        attempt,
        userId,
        sessionId,
        scope,
        tenantId,
        hash,
        envelope,
        idle,
        absolute,
      ] = values as [
        string,
        string,
        string,
        'identity' | 'tenant',
        string | null,
        string,
        string,
        Date,
        Date,
      ];
      const ticket = this.attempts.get(attempt);
      const now = Date.now();
      const ok =
        ticket !== undefined &&
        ticket.user_id === userId &&
        !ticket.consumed &&
        ticket.epoch === this.epochOf(userId) &&
        ticket.expires_at.getTime() > now &&
        idle.getTime() > now &&
        idle.getTime() <= absolute.getTime();
      if (!ok) return [{ ok: false }];
      ticket.consumed = true;
      this.rows.push({
        id: sessionId,
        user_id: userId,
        scope,
        tenant_id: tenantId,
        principal_epoch: ticket.epoch,
        handle_hash: hash,
        credential_envelope: envelope,
        generation: 0,
        state: 'ACTIVE',
        refresh_attempt: null,
        refresh_deadline: null,
        idle_expires_at: idle,
        absolute_expires_at: absolute,
        terminal_at: null,
        created_at: new Date(),
      });
      this.history.set(hash, sessionId);
      this.events.push({
        user_id: userId,
        session_id: sessionId,
        kind: 'CREATED',
      });
      return [{ ok: true }];
    }
    if (sql.includes('bff_read_session')) {
      const hash = values[0] as string;
      const row = this.rows.find((candidate) => candidate.handle_hash === hash);
      if (!row) return [];
      const now = Date.now();
      if (
        row.state !== 'ACTIVE' ||
        row.principal_epoch !== this.epochOf(row.user_id) ||
        row.idle_expires_at.getTime() <= now ||
        row.absolute_expires_at.getTime() <= now
      ) {
        return [];
      }
      return [{ ...row }];
    }
    // This model owns revocation, not token replay; SEC-061 executes the receipt SQL.
    if (sql.includes('bff_consume_refresh')) return [{ ok: true }];
    if (sql.includes('bff_claim_refresh')) {
      const [hash, attempt, deadline] = values as [string, string, Date];
      const row = this.rows.find((candidate) => candidate.handle_hash === hash);
      const now = Date.now();
      if (
        !row ||
        row.state !== 'ACTIVE' ||
        row.principal_epoch !== this.epochOf(row.user_id) ||
        deadline.getTime() <= now ||
        row.idle_expires_at.getTime() < deadline.getTime() ||
        row.absolute_expires_at.getTime() < deadline.getTime()
      ) {
        return [];
      }
      row.state = 'REFRESHING';
      row.refresh_attempt = attempt;
      row.refresh_deadline = deadline;
      this.events.push({
        user_id: row.user_id,
        session_id: row.id,
        kind: 'REFRESH_CLAIMED',
      });
      return [{ ...row }];
    }
    if (sql.includes('bff_finish_refresh')) {
      const [sessionId, userId, attempt, generation, hash, envelope, idle] =
        values as [string, string, string, number, string, string, Date];
      const row = this.rows.find((candidate) => candidate.id === sessionId);
      const now = Date.now();
      const ok =
        row !== undefined &&
        row.user_id === userId &&
        row.state === 'REFRESHING' &&
        row.principal_epoch === this.epochOf(userId) &&
        row.generation === generation &&
        row.refresh_attempt === attempt &&
        row.refresh_deadline !== null &&
        row.refresh_deadline.getTime() > now &&
        row.idle_expires_at.getTime() > now &&
        row.absolute_expires_at.getTime() > now &&
        idle.getTime() <= row.absolute_expires_at.getTime() &&
        row.handle_hash !== hash &&
        !this.history.has(hash);
      if (!ok) return [{ ok: false }];
      row.state = 'ACTIVE';
      row.generation += 1;
      row.handle_hash = hash;
      row.credential_envelope = envelope;
      row.idle_expires_at = idle;
      row.refresh_attempt = null;
      row.refresh_deadline = null;
      this.history.set(hash, row.id);
      this.events.push({
        user_id: userId,
        session_id: sessionId,
        kind: 'REFRESHED',
      });
      return [{ ok: true }];
    }
    if (sql.includes('bff_fail_refresh')) {
      const [sessionId, userId, attempt, generation] = values as [
        string,
        string,
        string,
        number,
      ];
      const row = this.rows.find((candidate) => candidate.id === sessionId);
      const ok =
        row !== undefined &&
        row.user_id === userId &&
        row.state === 'REFRESHING' &&
        row.generation === generation &&
        row.refresh_attempt === attempt;
      if (!ok) return [{ ok: false }];
      row.state = 'REAUTH_REQUIRED';
      row.credential_envelope = null;
      row.refresh_attempt = null;
      row.refresh_deadline = null;
      row.terminal_at = new Date();
      this.events.push({
        user_id: userId,
        session_id: sessionId,
        kind: 'REAUTH_REQUIRED',
      });
      return [{ ok: true }];
    }
    if (sql.includes('bff_revoke_session')) {
      const hash = values[0] as string;
      const sessionId = this.history.get(hash);
      const row = this.rows.find((candidate) => candidate.id === sessionId);
      if (!row || (row.state !== 'ACTIVE' && row.state !== 'REFRESHING')) {
        return [{ ok: false }];
      }
      row.state = 'REVOKED';
      row.credential_envelope = null;
      row.refresh_attempt = null;
      row.refresh_deadline = null;
      row.terminal_at = new Date();
      this.events.push({
        user_id: row.user_id,
        session_id: row.id,
        kind: 'REVOKED',
      });
      return [{ ok: true }];
    }
    if (sql.includes('bff_revoke_all')) {
      const userId = values[0] as string;
      // The transaction hook is driven from the principal row: a principal
      // that never began a login has no row and therefore no sessions.
      if (
        sql.includes('FROM public.bff_session_principals p') &&
        !this.epochs.has(userId)
      ) {
        return [];
      }
      if (!this.epochs.has(userId)) this.epochs.set(userId, 0);
      const epoch = this.epochOf(userId) + 1;
      this.epochs.set(userId, epoch);
      this.revokeAllRows(userId);
      this.events.push({
        user_id: userId,
        session_id: null,
        kind: 'ALL_REVOKED',
      });
      return [{ epoch }];
    }
    if (sql.includes('FOR UPDATE')) {
      return [{ epoch: this.epochOf(values[0] as string) }];
    }
    return [];
  }

  private execWrite(query: SqlQuery): number {
    const { sql, values } = query;
    if (sql.includes('pg_advisory_xact_lock')) return 0;
    if (sql.includes("SET state = 'REVOKED'")) {
      if (sql.includes('WHERE id =')) {
        const [sessionId, userId, tenantId] = values as [
          string,
          string,
          string,
        ];
        const hit = this.rows.filter(
          (row) =>
            row.id === sessionId &&
            row.user_id === userId &&
            (row.state === 'ACTIVE' || row.state === 'REFRESHING') &&
            ((row.scope === 'tenant' && row.tenant_id === tenantId) ||
              row.scope === 'identity'),
        );
        for (const row of hit) {
          row.state = 'REVOKED';
          row.credential_envelope = null;
          row.terminal_at = new Date();
          this.events.push({
            user_id: row.user_id,
            session_id: row.id,
            kind: 'REVOKED',
          });
        }
        return hit.length;
      }
      const [userId, tenantId] = values as [string, string];
      const hit = this.rows.filter(
        (row) =>
          row.user_id === userId &&
          (row.state === 'ACTIVE' || row.state === 'REFRESHING') &&
          ((row.scope === 'tenant' && row.tenant_id === tenantId) ||
            row.scope === 'identity'),
      );
      for (const row of hit) {
        row.state = 'REVOKED';
        row.credential_envelope = null;
        row.terminal_at = new Date();
        this.events.push({
          user_id: row.user_id,
          session_id: row.id,
          kind: 'REVOKED',
        });
      }
      return hit.length;
    }
    return 0;
  }
}

function keys() {
  return [
    {
      id: 'fr015',
      handleKey: randomBytes(32),
      encryptionKey: randomBytes(32),
    },
  ];
}

function bindingFor(
  sessionId: string,
  userId = USER,
  tenantId: string | null = TENANT,
): BffCredentialBinding {
  return {
    sessionId,
    userId,
    scope: tenantId === null ? 'identity' : 'tenant',
    tenantId,
    generation: 0,
  };
}

async function seedBffSession(
  db: DurableDb,
  crypto: BffSessionCrypto,
  userId = USER,
  tenantId: string | null = TENANT,
): Promise<{
  store: BffSessionStore;
  handle: string;
  binding: BffCredentialBinding;
}> {
  const store = new BffSessionStore({ $queryRaw: db.$queryRaw }, crypto);
  const attempt = await store.beginLogin(
    userId,
    new Date(Date.now() + 300_000),
  );
  const created = await store.create(
    attempt,
    { userId, tenantId, scope: tenantId === null ? 'identity' : 'tenant' },
    { accessToken: 'provider-access', refreshToken: 'provider-refresh' },
    new Date(Date.now() + 3_600_000),
    new Date(Date.now() + 43_200_000),
  );
  return { store, handle: created.handle, binding: created.binding };
}

function caller(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    userId: USER,
    tenantId: TENANT,
    role: 'teacher',
    sessionId: 'provider-portal-session',
    generation: 0,
    handleDigest: 'digest',
    providerSessionId: DEVICE_TOKEN,
    ...overrides,
  } as never;
}

/** The request-snapshot boundary's prisma reads (same shape as FR-014 proof). */
function authorizationDb(rows: {
  sessions: Array<{
    session_token: string;
    is_active: boolean | null;
    ended_at: Date | null;
  }>;
  roles: Array<{ role: string; organization_id: string | null }>;
}) {
  return {
    profiles: {
      findUnique: async () => ({
        tenant_id: TENANT,
        organization_id: null,
        status: 'active',
        updated_at: new Date(0),
        must_change_password: false,
      }),
    },
    tenants: {
      findUnique: async () => ({
        status: 'active',
        is_active: true,
        subscription_status: 'active',
      }),
    },
    user_roles: {
      findMany: async () =>
        rows.roles.map((role) => ({ ...role, tenant_id: TENANT })),
    },
    organizations: { findFirst: async () => null },
    access_grants: { findMany: async () => [] },
    access_grant_revocations: { findMany: async () => [] },
    tenant_security_settings: { findUnique: async () => null },
    user_sessions: { findMany: async () => rows.sessions },
    public_users: {
      findFirst: async () => ({
        status: 'active',
        deleted_at: null,
        tenant_id: TENANT,
      }),
    },
    $queryRaw: async () => [],
  };
}

const guardsOf = (target: object): unknown[] =>
  (Reflect.getMetadata(GUARDS_METADATA, target) as unknown[] | undefined) ?? [];

describe('BP-SESSION-REVOKE-001 FR-015 revocation proof', () => {
  const environment = {
    secret: process.env.SUPABASE_JWT_SECRET,
    url: process.env.SUPABASE_URL,
  };
  beforeAll(() => {
    process.env.SUPABASE_JWT_SECRET = ['fr-015-f', 'ixture-s', 'ecret'].join(
      '',
    );
    process.env.SUPABASE_URL = 'https://fr-015-fixture.supabase.co';
  });
  afterAll(() => {
    // Never leak the fixture's token settings into another suite in this worker.
    if (environment.secret === undefined)
      delete process.env.SUPABASE_JWT_SECRET;
    else process.env.SUPABASE_JWT_SECRET = environment.secret;
    if (environment.url === undefined) delete process.env.SUPABASE_URL;
    else process.env.SUPABASE_URL = environment.url;
  });

  it('a durable handle is stored only as a keyed digest, so a stolen or forged value is not a lookup key', async () => {
    const db = new DurableDb();
    const crypto = new BffSessionCrypto('fr015', keys());
    const session = await seedBffSession(db, crypto);
    expect(db.statements.length).toBeGreaterThan(0);
    // The plaintext handle is never a query argument; only its keyed digest is.
    for (const statement of db.statements) {
      expect(statement.sql).not.toContain(session.handle);
      expect(JSON.stringify(statement.values)).not.toContain(session.handle);
    }
    await expect(
      session.store.load(`${randomBytes(16).toString('base64url')}.forged`),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('a positive result on instance B ends at the next protected boundary after a durable revoke on instance A', async () => {
    const db = new DurableDb();
    const crypto = new BffSessionCrypto('fr015', keys());
    const session = await seedBffSession(db, crypto);
    const validator = jest.fn(async () => ({
      userId: USER,
      tenant_id: TENANT,
    }));
    const instanceB = new BffSessionAuthenticator(
      new BffSessionStore({ $queryRaw: db.$queryRaw }, crypto),
      { validateProviderAccessToken: validator },
    );
    await expect(instanceB.authenticate(session.handle)).resolves.toMatchObject(
      { userId: USER },
    );
    // The identity-wide transition is the real product path, not a flag.
    await revokeAllUserSessions(db as never, USER, {
      custodyActor: 'SESSION_OWNER',
    });
    expect(db.epochs.get(USER)).toBe(1);
    validator.mockClear();
    await expect(instanceB.authenticate(session.handle)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    // Denied from durable state before the expired-or-not provider token is
    // even validated: token expiry alone is not what revoked this session.
    expect(validator).not.toHaveBeenCalled();
  });

  it('an idle/absolute boundary is exact and skew-aware, and an expired row never reads', async () => {
    const db = new DurableDb();
    const crypto = new BffSessionCrypto('fr015', keys());
    const session = await seedBffSession(db, crypto);
    const deadline = 1_800_000_000_000;
    expect(isPastSessionBoundary(deadline, deadline - 1, 0)).toBe(false);
    expect(isPastSessionBoundary(deadline, deadline, 0)).toBe(true);
    expect(isPastSessionBoundary(deadline, deadline + 999, 1_000)).toBe(false);
    expect(isPastSessionBoundary(deadline, deadline + 1_000, 1_000)).toBe(true);
    const row = db.rows.find((candidate) => candidate.handle_hash !== '');
    expect(row).toBeDefined();
    row!.idle_expires_at = new Date(Date.now() - 1);
    await expect(session.store.load(session.handle)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('altered idle, absolute or access limits fail the release comparison at the approved value', () => {
    const approved = OPS_KEYS_001_SESSION_POLICY;
    expect(compareBffSessionPolicy({ ...approved })).toEqual([]);
    for (const field of [
      'idleMs',
      'absoluteMs',
      'providerTimeoutMs',
    ] as const) {
      expect(
        compareBffSessionPolicy({ ...approved, [field]: approved[field] + 1 }),
      ).toEqual([
        {
          field,
          approved: approved[field],
          actual: approved[field] + 1,
          reason: 'LONGER_THAN_APPROVED',
        },
      ]);
    }
    const altered: BffApprovedSessionPolicy = {
      ...approved,
      idleMs: approved.idleMs + 1,
    };
    expect(() => assertBffSessionPolicy(altered)).toThrow(
      BffSessionPolicyDriftError,
    );
    // Old fixed examples (24 h / 30 d) are not inherited.
    expect(approved.idleMs).toBe(3_600_000);
    expect(approved.absoluteMs).toBe(43_200_000);
  });

  it('a storage fault during revocation is an explicit unavailable state, never a silent success', async () => {
    const db = new DurableDb();
    const crypto = new BffSessionCrypto('fr015', keys());
    const session = await seedBffSession(db, crypto);
    db.failWhen = (sql) => sql.includes('bff_revoke_all');
    await expect(session.store.revokeAll(USER)).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
    // The detail never escapes; the stored ciphertext is still exactly one
    // ACTIVE chain (nothing half-revoked).
    await expect(session.store.load(session.handle)).resolves.toBeDefined();
    const state = db.rows.filter(
      (row) => row.user_id === USER && row.state === 'ACTIVE',
    );
    expect(state).toHaveLength(1);
    expect(state[0].credential_envelope).not.toBeNull();
  });

  it('event poll, push registration and offline replay intake all cross the same authenticated boundary', () => {
    expect(guardsOf(EventsController)).toEqual(
      expect.arrayContaining([SupabaseGuard, RolesGuard]),
    );
    expect(guardsOf(NotificationBroadcastController)).toEqual(
      expect.arrayContaining([SupabaseGuard, RolesGuard]),
    );
    expect(guardsOf(TypedOperationIntakeController)).toEqual(
      expect.arrayContaining([SupabaseGuard, RolesGuard]),
    );
    expect(guardsOf(SyncController)).toEqual(
      expect.arrayContaining([SupabaseGuard, RolesGuard]),
    );
  });

  it('the immutable request snapshot re-reads revocation every request and a removed role authorizes nothing', async () => {
    const roles = [{ role: 'admin', organization_id: null as string | null }];
    const sessions = [
      {
        session_token: DEVICE_TOKEN,
        is_active: true,
        ended_at: null as Date | null,
      },
    ];
    const db = authorizationDb({ roles, sessions });
    const principal = { subjectId: USER, sessionId: DEVICE_TOKEN };
    const live = await buildRequestAuthorizationSnapshot(
      db as never,
      principal,
    );
    expect(live.sessionRevoked).toBe(false);
    expect(
      authorizeRoleRows(live.roleRows, [APP_ROLES.ADMIN]).authorizedRoleRows,
    ).toHaveLength(1);

    sessions[0] = {
      session_token: DEVICE_TOKEN,
      is_active: false,
      ended_at: new Date(),
    };
    roles[0] = { role: 'teacher', organization_id: null };
    const after = await buildRequestAuthorizationSnapshot(
      db as never,
      principal,
    );
    expect(after.sessionRevoked).toBe(true);
    expect(principalLivenessFailure(after)).toBe('session_revoked');
    expect(
      authorizeRoleRows(after.roleRows, [APP_ROLES.ADMIN]).authorizedRoleRows,
    ).toHaveLength(0);
  });

  it('BP-SESSION-REVOKE-001 FR-015: revocation is a durable terminal transition observed at the next protected boundary, event poll, push registration and offline replay, wins the refresh race and leaves one chain or an explicit unavailable state under faults, and denies a stolen, fixated, expired, stale or narrowed authority while preserving recovery identity', async () => {
    expect(OPS_KEYS_001_SESSION_POLICY.idleMs).toBe(3_600_000);
    expect(OPS_KEYS_001_SESSION_POLICY.absoluteMs).toBe(43_200_000);

    const db = new DurableDb();
    db.seedDevice(DEVICE_TOKEN);
    // Same configured key material, separate instances: no object state is
    // shared between A and B, only the durable rows.
    const keyVersions = keys();
    const cryptoA = new BffSessionCrypto('fr015', keyVersions);
    const cryptoB = new BffSessionCrypto('fr015', keyVersions);
    const instanceA = new BffSessionStore({ $queryRaw: db.$queryRaw }, cryptoA);
    const instanceB = new BffSessionStore({ $queryRaw: db.$queryRaw }, cryptoB);

    // --- BP-BLUEPRINT-0125-R01: the durable store is the only authority ---
    const attempt = await instanceA.beginLogin(
      USER,
      new Date(Date.now() + 300_000),
    );
    const first = await instanceA.create(
      attempt,
      { userId: USER, tenantId: TENANT, scope: 'tenant' },
      { accessToken: 'provider-access', refreshToken: 'provider-refresh' },
      new Date(Date.now() + 3_600_000),
      new Date(Date.now() + 43_200_000),
    );
    const validatorB = jest.fn(async () => ({
      userId: USER,
      tenant_id: TENANT,
    }));
    const authenticatorB = new BffSessionAuthenticator(instanceB, {
      validateProviderAccessToken: validatorB,
    });
    // A positive authorization already served by instance B.
    await expect(
      authenticatorB.authenticate(first.handle),
    ).resolves.toMatchObject({ userId: USER });
    expect(await instanceB.load(first.handle)).toBeDefined();

    // The real revoke-all ceremony: device rows, tenant cutoff, BFF epoch and
    // one audit row in one transaction.
    const sessions = new WebNativeSessionService(db as never, REF_KEY, IDLE_MS);
    await expect(sessions.revokeAll(caller())).resolves.toEqual({
      status: 'REVOKED',
      current_included: true,
    });
    expect(db.epochs.get(USER)).toBe(1);
    expect(
      db.rows.find((row) => row.id === first.binding.sessionId),
    ).toMatchObject({
      state: 'REVOKED',
      credential_envelope: null,
    });
    expect(
      db.devices
        .filter((row) => row.user_id === USER)
        .every(
          (row) => row.is_active === false && row.ended_at instanceof Date,
        ),
    ).toBe(true);
    expect(
      db.devices.some(
        (row) => row.session_token === allSessionsRevokedToken(TENANT),
      ),
    ).toBe(true);
    expect(db.audits).toEqual([
      expect.objectContaining({
        action: 'SESSION_REVOKE_ALL',
        tenant_id: TENANT,
        resource_type: 'user_session',
      }),
    ]);
    // The denial is audited by the revocation row above and the credential is
    // erased; no history is deleted (the principal epoch row remains).
    expect(db.epochs.has(USER)).toBe(true);
    expect(
      db.statements.some((statement) => /DELETE/i.test(statement.sql)),
    ).toBe(false);

    // Instance B denies at its next boundary although the provider token is
    // still valid: no positive local cache or token expiry can extend access.
    validatorB.mockClear();
    await expect(
      authenticatorB.authenticate(first.handle),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(validatorB).not.toHaveBeenCalled();
    expect(
      await isSessionRevoked(
        db as never,
        USER,
        DEVICE_TOKEN,
        Math.floor(Date.now() / 1000),
        TENANT,
      ),
    ).toBe(true);
    await expect(
      assertBearerSessionLiveBeforeScope(db as never, {
        sub: USER,
        session_id: DEVICE_TOKEN,
        exp: Math.floor(Date.now() / 1000) + 3_600,
      }),
    ).rejects.toBeInstanceOf(UnauthorizedException);

    // The same boundary decision is what event poll, push registration and
    // offline replay intake run first (asserted guard wiring above), and the
    // strategy refuses before any business scope is read.
    const businessReads = {
      profiles: { findUnique: jest.fn() },
      user_sessions: db.user_sessions,
    };
    const strategy = new SupabaseStrategy(businessReads as never);
    await expect(
      strategy.validate({
        sub: USER,
        role: 'authenticated',
        session_id: DEVICE_TOKEN,
        iat: Math.floor(Date.now() / 1000) - 30,
        exp: Math.floor(Date.now() / 1000) + 3_600,
      }),
    ).rejects.toThrow(/signed out/i);
    expect(businessReads.profiles.findUnique).not.toHaveBeenCalled();

    // The authority guard re-checks the same durable fact and writes one
    // privacy-safe denial line (reason only, no principal/tenant/token).
    const warn = jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => undefined);
    try {
      const reflector = new Reflector();
      jest
        .spyOn(reflector, 'getAllAndOverride')
        .mockImplementation((key: unknown) =>
          key === ROLES_KEY ? [APP_ROLES.TEACHER] : undefined,
        );
      const guard = new RolesGuard(
        reflector,
        authorizationDb({
          sessions: [
            {
              session_token: DEVICE_TOKEN_2,
              is_active: false,
              ended_at: new Date(),
            },
          ],
          roles: [],
        }) as never,
      );
      const request = {
        method: 'GET',
        headers: {},
        user: { sub: USER, sessionId: DEVICE_TOKEN_2 },
      };
      const context = {
        getHandler: () => () => undefined,
        getClass: () => class {},
        switchToHttp: () => ({ getRequest: () => request }),
      } as never;
      await expect(guard.canActivate(context)).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
      const lines = warn.mock.calls.map((call) => String(call[0])).join('\n');
      expect(lines).toContain(
        'Access denied: principal not live (session_revoked)',
      );
      expect(lines).not.toContain(USER);
      expect(lines).not.toContain(TENANT);
      expect(lines).not.toContain(DEVICE_TOKEN_2);
    } finally {
      warn.mockRestore();
    }

    // --- AC BP-BLUEPRINT-0125-R01: the next request's snapshot is fenced ---
    const stale = await buildRequestAuthorizationSnapshot(
      authorizationDb({
        sessions: [
          {
            session_token: DEVICE_TOKEN_2,
            is_active: false,
            ended_at: new Date(),
          },
        ],
        roles: [],
      }) as never,
      { subjectId: USER, sessionId: DEVICE_TOKEN_2 },
    );
    expect(principalLivenessFailure(stale)).toBe('session_revoked');

    // --- AC BP-SESSION-REVOKE-AC-001: refresh races lose to revocation ---
    const attempt2 = await instanceA.beginLogin(
      USER,
      new Date(Date.now() + 300_000),
    );
    const refreshing = await instanceA.create(
      attempt2,
      { userId: USER, tenantId: TENANT, scope: 'tenant' },
      { accessToken: 'provider-access-2', refreshToken: 'provider-refresh-2' },
      new Date(Date.now() + 3_600_000),
      new Date(Date.now() + 43_200_000),
    );
    const claim = await instanceA.claimRefresh(
      refreshing.handle,
      new Date(Date.now() + 30_000),
    );
    await revokeAllUserSessions(db as never, USER, {
      custodyActor: 'SESSION_OWNER',
    });
    await expect(
      instanceB.finishRefresh(
        claim,
        { accessToken: 'late', refreshToken: 'late' },
        new Date(Date.now() + 3_600_000),
      ),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    // No second successor exists and the late finalization is dead.
    expect(
      db.rows.filter(
        (row) =>
          row.user_id === USER &&
          (row.state === 'ACTIVE' || row.state === 'REFRESHING'),
      ),
    ).toHaveLength(0);
    await expect(instanceB.load(refreshing.handle)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );

    // --- AC BP-BLUEPRINT-0126-R02: faults leave one chain or explicit state ---
    const lostAck = {
      $queryRaw: jest
        .fn()
        .mockResolvedValueOnce([{ installed: true }])
        .mockResolvedValueOnce([{ epoch: 0 }]),
    };
    await expect(
      revokeAllBffSessionsInTransaction(lostAck as never, USER),
    ).rejects.toBeInstanceOf(BffRevocationError);
    // A storage outage in the BFF half rolls the device half back: the caller
    // sees the failure and no half-revoked chain is left behind.
    const failDb = new DurableDb();
    failDb.seedDevice(DEVICE_TOKEN);
    const failStore = new BffSessionStore(
      { $queryRaw: failDb.$queryRaw },
      cryptoA,
    );
    const failSession = await failStore.create(
      await failStore.beginLogin(USER, new Date(Date.now() + 300_000)),
      { userId: USER, tenantId: TENANT, scope: 'tenant' },
      { accessToken: 'provider-access-3', refreshToken: 'provider-refresh-3' },
      new Date(Date.now() + 3_600_000),
      new Date(Date.now() + 43_200_000),
    );
    failDb.failWhen = (sql) => sql.includes('bff_revoke_all');
    await expect(
      new WebNativeSessionService(failDb as never, REF_KEY, IDLE_MS).revokeAll(
        caller(),
      ),
    ).rejects.toThrow('fixture storage outage detail');
    expect(
      failDb.devices.filter(
        (row) => row.session_token === DEVICE_TOKEN && row.is_active === true,
      ),
    ).toHaveLength(1);
    await expect(failStore.load(failSession.handle)).resolves.toBeDefined();

    // --- AC BP-BLUEPRINT-0155-R01: theft, fixation and expiry deny ---
    // A forged handle is not a lookup key (digest-only storage).
    await expect(
      instanceB.load(`${randomBytes(16).toString('base64url')}.forged`),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    // Ciphertext from one generation/scope moved into another row fails the
    // keyed binding: fixation cannot resurrect or impersonate.
    const moved = new DurableDb();
    const movedCrypto = new BffSessionCrypto('fr015', keys());
    const victim = await seedBffSession(moved, movedCrypto);
    const attackerBinding = bindingFor(
      victim.binding.sessionId,
      USER,
      OTHER_TENANT,
    );
    const swapped = movedCrypto.encrypt(
      { accessToken: 'attacker', refreshToken: 'attacker' },
      attackerBinding,
    );
    const victimRow = moved.rows.find(
      (row) => row.id === victim.binding.sessionId,
    );
    expect(victimRow).toBeDefined();
    victimRow!.credential_envelope = swapped;
    await expect(
      new BffSessionStore({ $queryRaw: moved.$queryRaw }, movedCrypto).load(
        victim.handle,
      ),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    // Clock expiry: an idle deadline that passed denies at the boundary.
    const expired = new DurableDb();
    const expiredCrypto = new BffSessionCrypto('fr015', keys());
    const expiredSession = await seedBffSession(expired, expiredCrypto);
    expired.rows[0].idle_expires_at = new Date(Date.now() - 1);
    await expect(
      new BffSessionStore({ $queryRaw: expired.$queryRaw }, expiredCrypto).load(
        expiredSession.handle,
      ),
    ).rejects.toBeInstanceOf(UnauthorizedException);

    // --- Recovery identity is preserved after revocation ---
    // The principal can begin one genuinely new chain; the old handle stays
    // terminal and no history row was deleted.
    const freshAttempt = await instanceA.beginLogin(
      USER,
      new Date(Date.now() + 300_000),
    );
    const recovered = await instanceA.create(
      freshAttempt,
      { userId: USER, tenantId: TENANT, scope: 'tenant' },
      { accessToken: 'new-access', refreshToken: 'new-refresh' },
      new Date(Date.now() + 3_600_000),
      new Date(Date.now() + 43_200_000),
    );
    await expect(instanceB.load(recovered.handle)).resolves.toBeDefined();
    await expect(instanceB.load(first.handle)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    // Its historical digest is retained as a revocation-only locator, so the
    // old handle can never authenticate while history is not deleted.
    expect(db.history.has(cryptoA.digestHandle(first.handle))).toBe(true);
    expect(db.history.size).toBeGreaterThanOrEqual(1);

    // --- Revocation scope: tenant-scoped revocation spares another tenant ---
    const scoped = new DurableDb();
    const scopedCrypto = new BffSessionCrypto('fr015', keys());
    const tenantSession = await seedBffSession(scoped, scopedCrypto);
    const otherTenantSession = await seedBffSession(
      scoped,
      scopedCrypto,
      OTHER_USER,
      OTHER_TENANT,
    );
    await revokeTenantBffSessionsInTransaction(scoped as never, USER, TENANT);
    await expect(
      new BffSessionStore({ $queryRaw: scoped.$queryRaw }, scopedCrypto).load(
        otherTenantSession.handle,
      ),
    ).resolves.toBeDefined();
    await expect(
      new BffSessionStore({ $queryRaw: scoped.$queryRaw }, scopedCrypto).load(
        tenantSession.handle,
      ),
    ).rejects.toBeInstanceOf(UnauthorizedException);

    // --- Offline replay remains an explicitly disabled operation ---
    // The intake route is behind the same boundary and no journey handler is
    // registered in this profile, so replay answers the disabled response.
    expect(guardsOf(TypedOperationIntakeController)).toEqual(
      expect.arrayContaining([SupabaseGuard, RolesGuard]),
    );
    expect(ALL_SESSIONS_REVOKED_TOKEN).toBe('__brightpath_revoke_all__');
  });
});
