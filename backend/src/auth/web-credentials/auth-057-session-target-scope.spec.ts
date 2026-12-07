import { ErrorCode } from '../../common/errors/error-codes';
import { SKIP_IDEMPOTENCY_KEY } from '../../common/skip-idempotency.decorator';
import { WEB_NATIVE_CREDENTIAL_ROLE_GRANTS } from '../../common/capabilities/web-native-credentials.capabilities';
import { WebNativeCredentialsController } from '../web-native-credentials.controller';
import { WebNativeSessionService } from '../web-native-credentials.helper';
import { sessionRevokeRef } from './session-facts.helper';

/**
 * AUTH-057 attack tests: GET auth/web-session/sessions passes
 * `target_user_id` and `reason` from the query, and
 * POST auth/web-session/sessions/:ref/revoke takes an opaque reference.
 * The REAL controller and WebNativeSessionService run over a Prisma double
 * (service_role: no RLS). Secure outcome: with the switch off both answer
 * 404 RELEASE.OPERATION.DISABLED; with it on, another user's sessions are
 * never listed (even by an administrator with a reason) and another user's
 * reference never resolves or revokes anything.
 */
const TENANT = '10000000-0000-4000-8000-000000000001';
const CALLER = 'aaaa0000-0000-4000-8000-000000000001';
const VICTIM = 'bbbb0000-0000-4000-8000-00000000000b';
const KEY = Buffer.alloc(32, 7);
const NOW = Date.now();
const HOUR = 3_600_000;

let mockRole = 'admin';
jest.mock('../web-ceremonies/ceremony-context.helper', () => ({
  resolveCeremonyContext: jest.fn(() =>
    Promise.resolve({
      userId: 'aaaa0000-0000-4000-8000-000000000001',
      tenantId: '10000000-0000-4000-8000-000000000001',
      role: mockRole,
      sessionId: 'caller-portal',
      generation: 0,
      handleDigest: 'digest',
    }),
  ),
}));
const mockRefusal = jest.fn(() => Promise.resolve());
jest.mock('../native-custody-audit.helper', () => ({
  ...jest.requireActual('../native-custody-audit.helper'),
  recordNativeCustodyRefusal: (...args: unknown[]) => mockRefusal(...args),
}));

type Row = Record<string, unknown>;
function makeDb() {
  const devices: Row[] = [
    {
      id: 'victim-phone',
      user_id: VICTIM,
      tenant_id: TENANT,
      session_token: 'tok-victim',
      user_agent: 'Android',
      started_at: new Date(NOW - 2 * HOUR),
      last_active_at: new Date(NOW - HOUR),
      is_active: true,
      ended_at: null,
    },
  ];
  const audits: Row[] = [];
  const writes: string[] = [];
  const db = {
    devices,
    audits,
    writes,
    bff_session_principals: {
      findUnique: jest.fn(() => Promise.resolve(null)),
    },
    bff_sessions: { findMany: jest.fn(() => Promise.resolve([])) },
    user_sessions: {
      findMany: jest.fn(({ where }: { where: Row }) =>
        Promise.resolve(
          devices.filter(
            (row) =>
              row.user_id === where.user_id &&
              row.tenant_id === where.tenant_id,
          ),
        ),
      ),
      updateMany: jest.fn(() => {
        writes.push('user_sessions.updateMany');
        return Promise.resolve({ count: 0 });
      }),
    },
    profiles: {
      findFirst: jest.fn(({ where }: { where: Row }) =>
        Promise.resolve(
          where.id === VICTIM && where.tenant_id === TENANT
            ? { id: VICTIM, tenant_id: TENANT }
            : null,
        ),
      ),
    },
    audit_logs: {
      create: jest.fn(({ data }: { data: Row }) => {
        audits.push(data);
        return Promise.resolve(data);
      }),
    },
    $queryRaw: jest.fn(() => Promise.resolve([])),
    $executeRaw: jest.fn(() => {
      writes.push('$executeRaw');
      return Promise.resolve(0);
    }),
    $transaction: jest.fn((fn: (tx: unknown) => Promise<unknown>) => fn(db)),
  };
  return db;
}

function controllerWith(listEnabled: boolean) {
  const db = makeDb();
  const sessions = new WebNativeSessionService(db, KEY, HOUR);
  const runtime = { listEnabled, sessions, policy: {}, context: {} };
  return { controller: new WebNativeCredentialsController(runtime), db };
}
const res = () => ({ set: jest.fn(), setHeader: jest.fn() });
const req = (key?: string) => ({
  user: { sessionId: null },
  headers: key ? { 'idempotency-key': key } : {},
});
const disabled = {
  status: 404,
  response: { code: ErrorCode.RELEASE_OPERATION_DISABLED },
};
const notFound = {
  status: 404,
  response: { code: ErrorCode.AUTH_SESSION_REF_NOT_FOUND },
};

describe('AUTH-057 web-session list/revoke never reach another principal', () => {
  beforeEach(() => {
    mockRole = 'admin';
    mockRefusal.mockClear();
  });

  it('AUTH-057: with the switch off, list and revoke-one answer 404 RELEASE.OPERATION.DISABLED before any read', async () => {
    const { controller, db } = controllerWith(false);
    await expect(
      controller.list(
        { target_user_id: VICTIM, reason: 'audit' },
        req(),
        res(),
      ),
    ).rejects.toMatchObject(disabled);
    await expect(
      controller.revokeOne(
        { ref: sessionRevokeRef(KEY, VICTIM, 'DEVICE', 'victim-phone') },
        {},
        req('intent-key-0001'),
        res(),
      ),
    ).rejects.toMatchObject(disabled);
    expect(db.profiles.findFirst).not.toHaveBeenCalled();
    expect(db.user_sessions.findMany).not.toHaveBeenCalled();
  });

  it.each(['admin', 'owner', 'principal', 'platform_admin', 'teacher'])(
    'AUTH-057: with the switch on, a same-tenant %s with a reason cannot list another user’s sessions',
    async (role) => {
      mockRole = role;
      const { controller, db } = controllerWith(true);
      await expect(
        controller.list(
          { target_user_id: VICTIM, reason: 'investigating a report' },
          req(),
          res(),
        ),
      ).rejects.toMatchObject(notFound);
      expect(db.user_sessions.findMany).not.toHaveBeenCalled();
      expect(db.audits).toEqual([]);
    },
  );

  it('AUTH-057: the other-principal grant table stays empty (deny by default)', () => {
    expect(Object.keys(WEB_NATIVE_CREDENTIAL_ROLE_GRANTS)).toEqual([]);
  });

  it('AUTH-057: another user’s revoke reference answers 404 and revokes nothing', async () => {
    const { controller, db } = controllerWith(true);
    const victimRef = sessionRevokeRef(KEY, VICTIM, 'DEVICE', 'victim-phone');
    const outcome = controller.revokeOne(
      { ref: victimRef },
      {},
      req('intent-key-0002'),
      res(),
    );
    await expect(outcome).rejects.toMatchObject(notFound);
    expect(db.user_sessions.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ user_id: CALLER, tenant_id: TENANT }),
      }),
    );
    expect(db.writes).toEqual([]);
    expect(db.devices[0]).toMatchObject({ is_active: true, ended_at: null });
    expect(mockRefusal).toHaveBeenCalledTimes(1);
  });

  it('AUTH-057: idempotent effects stay under the shared per-caller interceptor (never SkipIdempotency)', () => {
    for (const target of [
      WebNativeCredentialsController,
      WebNativeCredentialsController.prototype.revokeOne,
      WebNativeCredentialsController.prototype.revokeAll,
    ]) {
      expect(Reflect.getMetadata(SKIP_IDEMPOTENCY_KEY, target)).toBeUndefined();
    }
  });
});
