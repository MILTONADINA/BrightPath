import {
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  bindRefused,
  logoutRefused,
  ownerFact,
  presenterRefusal,
  recordBind,
  recordLogout,
  recordNativeCustodyEvent,
  recordPresented,
  recordPresenterRefused,
  recordProviderFailure,
  recordProviderRevoked,
  withNativeCustodyRefusal,
  type NativeCustodyFact,
} from './native-custody-audit.helper';
import {
  NativeOnlineProviderRevoker,
  NativeProviderRejection,
} from './native-provider-revocation-helper';
import { NativeSessionService } from './native-session.service';
import { sessionRevokeRef } from './web-credentials/session-facts.helper';
import {
  WebNativeSessionService,
  type WebNativeCaller,
} from './web-native-credentials.helper';

// ADR-012 F18 unit tier. The falsifier itself runs on a whole-chain PGlite
// database (adr012-f18-custody-audit.repo-contract.test.ts); this spec pins the
// statement shape and every branch inside the backend-only canonical mount.

const TENANT = '10000000-0000-4000-8000-000000000001';
const USER = '20000000-0000-4000-8000-000000000001';
const SESSION = '30000000-0000-4000-8000-000000000001';
const scope = { userId: USER, tenantId: TENANT };

/** A writer that records the Prisma.Sql it was handed. */
function writer() {
  const sent: Prisma.Sql[] = [];
  const tx = {
    $executeRaw: jest.fn(async (query: Prisma.Sql) => {
      sent.push(query);
      return 1;
    }),
  };
  const db = {
    $transaction: jest.fn(async <T>(work: (t: never) => Promise<T>) =>
      work(tx as never),
    ),
  };
  const facts = () =>
    sent.map((query) => {
      // The tenant-less table has no tenant column: its values are user, session, event, outcome, actor.
      if (query.sql.includes('native_session_custody_unscoped_events')) {
        const [userId, sessionId, event, outcome, actor] = query.values;
        return { tenantId: null, userId, sessionId, event, outcome, actor };
      }
      const [tenantId, userId, sessionId, event, outcome, actor] = query.values;
      return { tenantId, userId, sessionId, event, outcome, actor };
    });
  return { tx, db, sent, facts };
}

describe('ADR-012 F18 native custody audit helper', () => {
  it('writes one INSERT with only ids and the closed vocabulary', async () => {
    const { tx, sent } = writer();
    const fact: NativeCustodyFact = {
      event: 'BIND',
      outcome: 'ACCEPTED',
      actor: 'NATIVE_SESSION_HOLDER',
      tenantId: TENANT,
      userId: USER,
      sessionId: SESSION,
    };
    await recordNativeCustodyEvent(tx as never, fact);
    expect(sent).toHaveLength(1);
    expect(sent[0].text).toContain(
      'INSERT INTO public.native_session_custody_events',
    );
    expect(sent[0].text).toContain(
      '(tenant_id, user_id, session_id, event, outcome, actor_class)',
    );
    expect(sent[0].values).toEqual([
      TENANT,
      USER,
      SESSION,
      'BIND',
      'ACCEPTED',
      'NATIVE_SESSION_HOLDER',
    ]);
  });

  it('routes a tenant-less fact to the unscoped table and a tenant-bound fact to the tenant table', async () => {
    const { tx, sent } = writer();
    await recordNativeCustodyEvent(tx as never, {
      event: 'BIND',
      outcome: 'ACCEPTED',
      actor: 'NATIVE_SESSION_HOLDER',
      tenantId: null,
      userId: USER,
      sessionId: SESSION,
    });
    await recordNativeCustodyEvent(tx as never, {
      event: 'BIND',
      outcome: 'ACCEPTED',
      actor: 'NATIVE_SESSION_HOLDER',
      tenantId: TENANT,
      userId: USER,
      sessionId: SESSION,
    });
    expect(sent).toHaveLength(2);
    expect(sent[0].sql).toContain(
      'INSERT INTO public.native_session_custody_unscoped_events',
    );
    expect(sent[0].sql).not.toContain('tenant_id');
    expect(sent[1].sql).toContain(
      'INSERT INTO public.native_session_custody_events',
    );
    expect(sent[1].values).toEqual([
      TENANT,
      USER,
      SESSION,
      'BIND',
      'ACCEPTED',
      'NATIVE_SESSION_HOLDER',
    ]);
  });

  it('names each event, outcome and actor class', async () => {
    const { tx, db, facts } = writer();
    await recordBind(tx as never, scope, SESSION);
    await recordLogout(tx as never, scope, SESSION);
    await recordProviderRevoked(tx as never, scope, SESSION);
    await recordPresented(tx as never, scope, SESSION, false);
    await recordPresented(tx as never, scope, SESSION, true);
    await recordPresenterRefused(db as never, SESSION);
    expect(facts()).toEqual([
      {
        ...ids(),
        event: 'BIND',
        outcome: 'ACCEPTED',
        actor: 'NATIVE_SESSION_HOLDER',
      },
      {
        ...ids(),
        event: 'LOGOUT',
        outcome: 'ACCEPTED',
        actor: 'NATIVE_SESSION_HOLDER',
      },
      {
        ...ids(),
        event: 'PROVIDER_REVOCATION',
        outcome: 'ACCEPTED',
        actor: 'IDENTITY_PROVIDER',
      },
      {
        ...ids(),
        event: 'CAPABILITY_REVOKE',
        outcome: 'ACCEPTED',
        actor: 'CAPABILITY_PRESENTER',
      },
      {
        ...ids(),
        event: 'CAPABILITY_REVOKE',
        outcome: 'REPLAY',
        actor: 'CAPABILITY_PRESENTER',
      },
      // A refused presenter names no tenant and no principal.
      {
        tenantId: null,
        userId: null,
        sessionId: SESSION,
        event: 'CAPABILITY_REVOKE',
        outcome: 'REJECTED',
        actor: 'CAPABILITY_PRESENTER',
      },
    ]);
    expect(bindRefused(scope, null)).toMatchObject({
      event: 'BIND',
      outcome: 'REJECTED',
      sessionId: null,
    });
    expect(logoutRefused(scope, SESSION)).toMatchObject({
      event: 'LOGOUT',
      outcome: 'REJECTED',
    });
    expect(presenterRefusal(SESSION)).toMatchObject({
      tenantId: null,
      userId: null,
    });
    expect(ownerFact('ACCEPTED', TENANT, USER, SESSION)).toMatchObject({
      event: 'DEVICE_SESSION_REVOKE',
      actor: 'SESSION_OWNER',
    });
  });

  it('records a refusal only for the typed native refusal, then rethrows it unchanged', async () => {
    const { db, facts } = writer();
    const refusal = () => bindRefused(scope, SESSION);
    await expect(
      withNativeCustodyRefusal(db as never, async () => 'ok', refusal),
    ).resolves.toBe('ok');
    expect(facts()).toHaveLength(0);

    const other = new Error('storage outage');
    await expect(
      withNativeCustodyRefusal(
        db as never,
        () => Promise.reject(other),
        refusal,
      ),
    ).rejects.toBe(other);
    expect(facts()).toHaveLength(0);

    const denied = new UnauthorizedException('Native session denied');
    await expect(
      withNativeCustodyRefusal(
        db as never,
        () => Promise.reject(denied),
        refusal,
      ),
    ).rejects.toBe(denied);
    expect(facts()).toEqual([
      {
        ...ids(),
        event: 'BIND',
        outcome: 'REJECTED',
        actor: 'NATIVE_SESSION_HOLDER',
      },
    ]);
  });

  it('tells an explicit provider rejection from an indeterminate provider answer', async () => {
    const { db, facts } = writer();
    await recordProviderFailure(
      db as never,
      new NativeProviderRejection(),
      scope,
      SESSION,
    );
    await recordProviderFailure(
      db as never,
      new ServiceUnavailableException(),
      scope,
      SESSION,
    );
    expect(facts().map((fact) => fact.outcome)).toEqual([
      'REJECTED',
      'INDETERMINATE',
    ]);
  });
});

describe('ADR-012 F18 capability revoke under a storage failure', () => {
  it('rethrows a non-refusal error and writes no refusal row', async () => {
    const outage = new Error('storage outage');
    const db = { $transaction: jest.fn().mockRejectedValueOnce(outage) };
    const native = new NativeSessionService(
      db as never,
      new NativeOnlineProviderRevoker(
        'https://identity.example.test',
        'fixture-public-key',
        async () => new Response(null, { status: 204 }),
      ),
    );
    await expect(
      native.revoke(
        { ...scope, providerSessionId: SESSION },
        SESSION,
        'fixture-capability',
      ),
    ).rejects.toBe(outage);
    expect(db.$transaction).toHaveBeenCalledTimes(1);
  });
});

describe('ADR-012 F18 provider rejection keeps the published 503', () => {
  const revoker = (status: number) =>
    new NativeOnlineProviderRevoker(
      'https://identity.example.test',
      'fixture-public-key',
      async () => new Response(null, { status }),
    );

  it.each([401, 403])(
    'a %i answer is a NativeProviderRejection with the indeterminate body',
    async (status) => {
      const failure = await revoker(status)
        .revoke('fixture-access')
        .then(
          () => null,
          (error: unknown) => error,
        );
      expect(failure).toBeInstanceOf(NativeProviderRejection);
      expect(failure).toBeInstanceOf(ServiceUnavailableException);
      expect((failure as ServiceUnavailableException).getStatus()).toBe(503);
      expect((failure as ServiceUnavailableException).getResponse()).toEqual({
        status: 'INDETERMINATE',
        providerRevocation: 'PENDING',
      });
    },
  );

  it.each([500, 429, 400])(
    'a %i answer stays indeterminate, never a rejection',
    async (status) => {
      const failure = await revoker(status)
        .revoke('fixture-access')
        .then(
          () => null,
          (error: unknown) => error,
        );
      expect(failure).toBeInstanceOf(ServiceUnavailableException);
      expect(failure).not.toBeInstanceOf(NativeProviderRejection);
    },
  );
});

describe('ADR-012 F18 device-session revoke custody row', () => {
  const REF_KEY = Buffer.alloc(32, 3);
  const caller: WebNativeCaller = {
    userId: USER,
    tenantId: TENANT,
    role: 'teacher',
    sessionId: 'portal-session',
    generation: 0,
    handleDigest: 'd',
    providerSessionId: null,
  };
  const started = new Date('2026-01-01T00:00:00Z');

  function service(count: number) {
    const { tx, facts, sent } = writer();
    const audit = jest.fn().mockResolvedValue({});
    const updateMany = jest.fn().mockResolvedValue({ count });
    const client = {
      ...tx,
      bff_session_principals: { findUnique: jest.fn().mockResolvedValue(null) },
      bff_sessions: { findMany: jest.fn() },
      user_sessions: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: SESSION,
            session_token: 'provider-session',
            user_agent: null,
            started_at: started,
            last_active_at: started,
            is_active: true,
            ended_at: null,
          },
        ]),
        updateMany,
      },
      audit_logs: { create: audit },
    };
    const prisma = {
      ...client,
      $transaction: jest.fn(async <T>(work: (t: unknown) => Promise<T>) =>
        work(client),
      ),
    };
    const svc = new WebNativeSessionService(
      prisma as never,
      REF_KEY,
      3_600_000,
    );
    return { svc, facts, audit, sent, updateMany };
  }
  const ref = sessionRevokeRef(REF_KEY, USER, 'DEVICE', SESSION);

  it('accepted: one custody statement in the revoke transaction beside the audit_logs row, limited to a native-bound session (INV-SEC-088)', async () => {
    const { svc, audit, sent, updateMany } = service(1);
    await expect(svc.revokeOne(caller, ref)).resolves.toEqual({
      status: 'REVOKED',
      current_included: false,
    });
    expect(sent).toHaveLength(1);
    const statement = sent[0];
    expect(statement.sql).toContain(
      'INSERT INTO public.native_session_custody_events',
    );
    // A portal-only device row is not native custody: the row is written only
    // through the native-bound join, never straight from the request.
    expect(statement.sql).toContain(
      'JOIN public.native_session_revocations r ON r.session_id = s.id',
    );
    const endedAt = (
      updateMany.mock.calls[0][0] as { data: { ended_at: Date } }
    ).data.ended_at;
    expect(statement.values).toEqual([
      'SESSION_OWNER',
      USER,
      TENANT,
      [SESSION],
      endedAt,
    ]);
    expect(audit).toHaveBeenCalledTimes(1);
  });

  it('a lost race (the row ended concurrently) is a replay: no custody row', async () => {
    const { svc, facts } = service(0);
    await svc.revokeOne(caller, ref);
    expect(facts()).toHaveLength(0);
  });

  it('rejected: one custody row without the presented reference', async () => {
    const { svc, facts } = service(1);
    await expect(svc.revokeOne(caller, 'R'.repeat(43))).rejects.toMatchObject({
      code: 'AUTH.SESSION.REF_NOT_FOUND',
    });
    expect(facts()).toEqual([
      {
        tenantId: TENANT,
        userId: USER,
        sessionId: null,
        event: 'DEVICE_SESSION_REVOKE',
        outcome: 'REJECTED',
        actor: 'SESSION_OWNER',
      },
    ]);
  });
});

function ids() {
  return { tenantId: TENANT, userId: USER, sessionId: SESSION };
}
