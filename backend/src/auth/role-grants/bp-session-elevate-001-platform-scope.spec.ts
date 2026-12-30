import { createHash } from 'crypto';
/**
 * INV-AUTHZ-044 / BP-SESSION-ELEVATE-001 FR-009 + BP-GRANT-ISSUE-001 FR-009:
 * the tenant-less platform operator can step up for the platform control
 * plane (password + TOTP, same budget, replay and expiry rules), and an
 * elevation's scope (tenant vs platform) must match the route's scope.
 */
import type { ExecutionContext } from '@nestjs/common';
import { RecentReauthGuard } from '../recent-reauth.guard';
import { RoleGrantsController } from './role-grants.controller';
import { PlatformAdministratorInvitationsController } from '../../identity/platform-administrator-invitations.controller';
import { PlatformTenantsController } from '../../platform/platform-tenants.controller';
import { ElevationProofCeremony } from '../web-ceremonies/elevation-proof.helper';
import type { CeremonyContext } from '../web-ceremonies/ceremony-context.helper';
import { PurposeElevationVerifier } from '../web-credentials/purpose-elevation.helper';
import { SessionElevationStore } from '../web-credentials/session-elevation.store';
import {
  ELEVATION_WINDOW_MS,
  evaluateElevation,
} from '../web-credentials/session-elevation.policy';

jest.mock('../bff-request-intake.guard', () => ({
  hasValidatedBffPrincipal: () => true,
}));

const T0 = Date.UTC(2026, 10, 20, 9);
// INV-SEC-268: the invitation route admits only an elevation bound to its exact request.
const INVITE_OPERATION = 'identity.platform_administrator.invitation_issue';
const INVITE_TENANT = '00000000-0000-4000-8000-000000000001';
const INVITE_BODY = {
  intent_id: 'intent-1',
  leaf_school_id: 'school-1',
  contact_email: 'invitee@example.org',
};
const inviteDigest = (value: unknown) =>
  `sha256:${createHash('sha256').update(JSON.stringify(value)).digest('hex')}`;
const INVITE_BINDING = {
  idempotencyKey: inviteDigest([INVITE_OPERATION, INVITE_BODY.intent_id]),
  evidenceDigest: inviteDigest({
    operation: INVITE_OPERATION,
    tenant_id: INVITE_TENANT,
    ...INVITE_BODY,
  }),
};
const INVITE_REQUEST = {
  params: { tenantId: INVITE_TENANT },
  body: INVITE_BODY,
};
const proof = { password: 'pw', factorRef: 'f1', code: '123456' };

function rows() {
  const data: Array<Record<string, unknown>> = [];
  // Equality, plus the lte/gt date windows the store filters on (as Postgres would).
  const meets = (actual: unknown, want: unknown): boolean => {
    if (want instanceof Date)
      return actual instanceof Date && actual.getTime() === want.getTime();
    if (want === null || typeof want !== 'object') return actual === want;
    const range = want as { lte?: Date; gt?: Date };
    return (
      actual instanceof Date &&
      (range.lte === undefined || actual <= range.lte) &&
      (range.gt === undefined || actual > range.gt)
    );
  };
  const match = (r: Record<string, unknown>, w: Record<string, unknown>) =>
    Object.entries(w).every(([k, v]) => meets(r[k], v));
  const session_elevations = {
    updateMany: async ({
      where,
      data: d,
    }: {
      where: Record<string, unknown>;
      data: Record<string, unknown>;
    }) => {
      let count = 0;
      for (const r of data)
        if (match(r, where)) {
          Object.assign(r, d);
          count += 1;
        }
      return { count };
    },
    create: async ({ data: d }: { data: Record<string, unknown> }) => {
      data.push({ revoked_at: null, consumed_at: null, ...d });
      return d;
    },
    findFirst: async ({ where }: { where: Record<string, unknown> }) =>
      [...data].reverse().find((r) => match(r, where)) ?? null,
  };
  const tx = { session_elevations };
  return {
    ...tx,
    data,
    $transaction: async (cb: (t: typeof tx) => unknown) => cb(tx),
  };
}

function build(
  session: { tenantId: string | null; role: string },
  opts: { noOperatorLookup?: boolean } = {},
) {
  let now = T0;
  const grantLive = { value: true };
  const signals = { emit: jest.fn() };
  const audit = jest.fn().mockResolvedValue(undefined);
  const prisma = rows();
  const store = new SessionElevationStore(prisma as never);
  const budget = {
    reserve: jest.fn().mockResolvedValue('res'),
    fail: jest.fn().mockResolvedValue(undefined),
    release: jest.fn().mockResolvedValue(undefined),
  };
  const bindings = {
    active: async () => [
      { id: 'f1', providerFactorId: 'pf1', factorVersion: 1 },
    ],
    recordStep: jest.fn().mockResolvedValue(true),
  };
  const operatorLookup = async () =>
    grantLive.value && session.role === 'platform_operator';
  const ceremony = new ElevationProofCeremony({
    bindings: bindings as never,
    budget: budget as never,
    provider: {
      verifyPassword: async () => true,
      verifyTotp: async () => true,
    } as never,
    elevations: store,
    signals: signals as never,
    platformAudit: audit,
    // Stands for the live platform-operator GRANT lookup (never a role label).
    platformOperator: opts.noOperatorLookup ? undefined : operatorLookup,
    now: () => now,
  });
  const ctx = (): CeremonyContext =>
    ({
      userId: 'op',
      tenantId: session.tenantId,
      role: session.role,
      sessionId: 's1',
      generation: 1,
    }) as CeremonyContext;
  const runtime = {
    context: {
      policy: { sessionHandle: () => 'opaque' },
      store: {
        load: async () => ({
          binding: {
            userId: 'op',
            tenantId: session.tenantId,
            sessionId: 's1',
            generation: 1,
          },
        }),
      },
      crypto: { digestHandle: () => 'digest' },
    },
    purposeElevation: new PurposeElevationVerifier({
      bindings: bindings as never,
      elevations: store,
      // Wired as web-ceremonies.runtime.ts wires it in production.
      consumeInvitation: (request, binding, nowMs) =>
        store.consumeInvitation(request, binding, nowMs),
      platformOperator: opts.noOperatorLookup ? undefined : operatorLookup,
      now: () => now,
    }),
  };
  const guard = new RecentReauthGuard({} as never, runtime as never);
  const route = (
    handler: string,
    controller: {
      name: string;
      prototype: Record<string, unknown>;
    } = RoleGrantsController as never,
    extra: Record<string, unknown> = {},
  ) => {
    const request = {
      ...extra,
      user: {
        userId: 'op',
        sub: 'op',
        tenant_id: session.tenantId,
        role: session.role,
      },
    };
    return guard.canActivate({
      getClass: () => controller,
      getHandler: () => controller.prototype[handler],
      switchToHttp: () => ({ getRequest: () => request }),
    } as unknown as ExecutionContext);
  };
  return {
    ceremony,
    ctx,
    route,
    budget,
    bindings,
    prisma,
    advance: (ms: number) => (now += ms),
    grantLive,
    signals,
    audit,
  };
}

const REQUIRED = { code: 'AUTH.ELEVATION.REQUIRED' };

describe('BP-SESSION-ELEVATE-001 FR-009 platform-scope elevation (INV-AUTHZ-044)', () => {
  it('BP-SESSION-ELEVATE-001 FR-009 / BP-GRANT-ISSUE-001 FR-009: a tenant-less operator elevates for PLATFORM_ROLE_GRANT and then passes the issue and revoke platform grant routes', async () => {
    const t = build({ tenantId: null, role: 'platform_operator' });
    await expect(t.route('issuePlatform')).rejects.toMatchObject(REQUIRED);
    await expect(
      t.ceremony.elevate(t.ctx(), 'PLATFORM_ROLE_GRANT', proof),
    ).resolves.toEqual({
      expiresAt: new Date(T0 + ELEVATION_WINDOW_MS),
    });
    expect(t.prisma.data[0]).toMatchObject({
      tenant_id: null,
      purpose: 'PLATFORM_ROLE_GRANT',
      user_id: 'op',
      session_id: 's1',
    });
    await expect(t.route('issuePlatform')).resolves.toBe(true);
    await expect(t.route('revokePlatform')).resolves.toBe(true);
  });

  it('BP-SESSION-ELEVATE-001 FR-009: a tenant-less session is refused elevation for every tenant purpose before any proof or budget', async () => {
    const t = build({ tenantId: null, role: 'platform_operator' });
    for (const purpose of [
      'ROLE_GRANT',
      'FACTOR_CHANGE',
      'TENANT_LIFECYCLE',
    ] as const) {
      await expect(
        t.ceremony.elevate(t.ctx(), purpose, proof),
      ).rejects.toMatchObject(REQUIRED);
    }
    expect(t.budget.reserve).not.toHaveBeenCalled();
    expect(t.prisma.data).toHaveLength(0);
  });

  it('BP-SESSION-ELEVATE-001 FR-009: a tenant session cannot elevate for the platform purpose and a non-operator tenant-less session cannot either', async () => {
    const tenant = build({ tenantId: 't1', role: 'school_administrator' });
    await expect(
      tenant.ceremony.elevate(tenant.ctx(), 'PLATFORM_ROLE_GRANT', proof),
    ).rejects.toMatchObject(REQUIRED);
    const other = build({ tenantId: null, role: 'teacher' });
    await expect(
      other.ceremony.elevate(other.ctx(), 'PLATFORM_ROLE_GRANT', proof),
    ).rejects.toMatchObject(REQUIRED);
    expect(tenant.budget.reserve).not.toHaveBeenCalled();
    expect(other.budget.reserve).not.toHaveBeenCalled();
  });

  it('BP-SESSION-ELEVATE-001 FR-009: a platform elevation does not unlock a tenant route', async () => {
    const t = build({ tenantId: null, role: 'platform_operator' });
    await t.ceremony.elevate(t.ctx(), 'PLATFORM_ROLE_GRANT', proof);
    await expect(t.route('issue')).rejects.toMatchObject(REQUIRED);
    await expect(t.route('revoke')).rejects.toMatchObject(REQUIRED);
    // Even a forged tenant-bound row of the platform purpose on a tenant session denies.
    const tenant = build({ tenantId: 't1', role: 'school_administrator' });
    tenant.prisma.data.push({
      tenant_id: 't1',
      user_id: 'op',
      session_id: 's1',
      session_generation: 1,
      purpose: 'PLATFORM_ROLE_GRANT',
      factor_id: 'pf1',
      factor_version: 1,
      granted_at: new Date(T0 - 1),
      expires_at: new Date(T0 + 60_000),
      revoked_at: null,
    });
    await expect(tenant.route('issuePlatform')).rejects.toMatchObject(REQUIRED);
  });

  it('BP-SESSION-ELEVATE-001 FR-009: a tenant elevation does not unlock the platform routes', async () => {
    const t = build({ tenantId: 't1', role: 'school_administrator' });
    await t.ceremony.elevate(t.ctx(), 'ROLE_GRANT', proof);
    await expect(t.route('issue')).resolves.toBe(true);
    await expect(t.route('issuePlatform')).rejects.toMatchObject(REQUIRED);
    await expect(t.route('revokePlatform')).rejects.toMatchObject(REQUIRED);
  });

  it('BP-SESSION-ELEVATE-001 FR-009 / FR-014: platform elevation keeps the budget, single-use TOTP step and 15 minute expiry', async () => {
    const t = build({ tenantId: null, role: 'platform_operator' });
    t.bindings.recordStep.mockResolvedValueOnce(false);
    await expect(
      t.ceremony.elevate(t.ctx(), 'PLATFORM_ROLE_GRANT', proof),
    ).rejects.toThrow();
    expect(t.budget.reserve).toHaveBeenCalledWith(
      'op',
      'ELEVATE_ROLE_GRANT',
      T0,
    );
    expect(t.budget.fail).toHaveBeenCalledWith('res');
    expect(t.prisma.data).toHaveLength(0);
    await t.ceremony.elevate(t.ctx(), 'PLATFORM_ROLE_GRANT', proof);
    expect(t.budget.release).toHaveBeenCalledWith('res');
    await expect(t.route('issuePlatform')).resolves.toBe(true);
    t.advance(ELEVATION_WINDOW_MS);
    await expect(t.route('issuePlatform')).rejects.toMatchObject(REQUIRED);
  });

  it('BP-SESSION-ELEVATE-001 FR-009: the verifier alone refuses a scope-mismatched purpose without consulting the store', async () => {
    const decide = jest.fn().mockResolvedValue({ elevated: true });
    const verifier = new PurposeElevationVerifier({
      bindings: {
        active: async () => [{ providerFactorId: 'pf1', factorVersion: 1 }],
      } as never,
      elevations: { decide },
      platformOperator: async () => true,
    });
    const base = {
      userId: 'op',
      sessionId: 's1',
      generation: 1,
      role: 'x',
      handleDigest: 'd',
    };
    await expect(
      verifier.isElevated({ ...base, tenantId: null }, 'ROLE_GRANT'),
    ).resolves.toBe(false);
    await expect(
      verifier.isElevated({ ...base, tenantId: 't1' }, 'PLATFORM_ROLE_GRANT'),
    ).resolves.toBe(false);
    expect(decide).not.toHaveBeenCalled();
    await expect(
      verifier.isElevated({ ...base, tenantId: null }, 'PLATFORM_ROLE_GRANT'),
    ).resolves.toBe(true);
  });

  it('BP-SESSION-ELEVATE-001 FR-009: the stored-record decision denies a scope-mismatched request even for an otherwise valid row', () => {
    const row = (tenantId: string | null, purpose: string) => ({
      tenantId,
      userId: 'op',
      sessionId: 's1',
      sessionGeneration: 1,
      purpose,
      factorId: 'pf1',
      factorVersion: 1,
      grantedAt: new Date(T0 - 1),
      expiresAt: new Date(T0 + 1000),
      revokedAt: null,
    });
    const req = (
      tenantId: string | null,
      purpose: 'ROLE_GRANT' | 'PLATFORM_ROLE_GRANT',
    ) => ({
      tenantId,
      userId: 'op',
      sessionId: 's1',
      sessionGeneration: 1,
      purpose,
      currentFactor: { id: 'pf1', version: 1 },
    });
    expect(
      evaluateElevation(
        row('t1', 'PLATFORM_ROLE_GRANT'),
        req('t1', 'PLATFORM_ROLE_GRANT'),
        T0,
      ),
    ).toEqual({ elevated: false, reason: 'SCOPE_MISMATCH' });
    expect(
      evaluateElevation(row(null, 'ROLE_GRANT'), req(null, 'ROLE_GRANT'), T0),
    ).toEqual({ elevated: false, reason: 'SCOPE_MISMATCH' });
    expect(
      evaluateElevation(
        row(null, 'PLATFORM_ROLE_GRANT'),
        req(null, 'PLATFORM_ROLE_GRANT'),
        T0,
      ),
    ).toEqual({ elevated: true });
  });

  it('BP-INVITATION-ISSUE-001 FR-025 / BP-TENANT-RESTRICT-001 FR-022: the operator invitation and tenant lifecycle routes need a live platform elevation; tenant elevation and no elevation are refused', async () => {
    const invite = PlatformAdministratorInvitationsController as never;
    const tenants = PlatformTenantsController as never;
    const op = build({ tenantId: null, role: 'platform_operator' });
    await expect(
      op.route('issue', invite, INVITE_REQUEST),
    ).rejects.toMatchObject(REQUIRED);
    await expect(op.route('updateTenant', tenants)).rejects.toMatchObject(
      REQUIRED,
    );
    await op.ceremony.elevate(op.ctx(), 'PLATFORM_ROLE_GRANT', proof);
    // SEC-128: a purpose-only elevation never issues an invitation; one bound to
    // this exact request does, once.
    await expect(
      op.route('issue', invite, INVITE_REQUEST),
    ).rejects.toMatchObject(REQUIRED);
    await op.ceremony.elevate(
      op.ctx(),
      'PLATFORM_ROLE_GRANT',
      proof,
      INVITE_BINDING,
    );
    await expect(op.route('issue', invite, INVITE_REQUEST)).resolves.toBe(true);
    await expect(
      op.route('issue', invite, INVITE_REQUEST),
    ).rejects.toMatchObject(REQUIRED);
    // The role-grant purpose does not unlock tenant lifecycle.
    await expect(op.route('updateTenant', tenants)).rejects.toMatchObject(
      REQUIRED,
    );
    await op.ceremony.elevate(op.ctx(), 'PLATFORM_TENANT_LIFECYCLE', proof);
    expect(op.budget.reserve).toHaveBeenLastCalledWith(
      'op',
      'ELEVATE_TENANT_LIFECYCLE',
      expect.any(Number),
    );
    await expect(op.route('updateTenant', tenants)).resolves.toBe(true);
    await expect(op.route('createTenant', tenants)).resolves.toBe(true);
    // A tenant elevation (even ROLE_GRANT) never admits the platform routes.
    const tenant = build({ tenantId: 't1', role: 'school_administrator' });
    await tenant.ceremony.elevate(tenant.ctx(), 'ROLE_GRANT', proof);
    await expect(
      tenant.route('issue', invite, INVITE_REQUEST),
    ).rejects.toMatchObject(REQUIRED);
    await expect(tenant.route('updateTenant', tenants)).rejects.toMatchObject(
      REQUIRED,
    );
  });

  it('BP-SESSION-ELEVATE-001 FR-009: with no platform-operator grant lookup wired, no session can elevate for a platform purpose', async () => {
    const t = build(
      { tenantId: null, role: 'platform_operator' },
      { noOperatorLookup: true },
    );
    await expect(
      t.ceremony.elevate(t.ctx(), 'PLATFORM_TENANT_LIFECYCLE', proof),
    ).rejects.toMatchObject(REQUIRED);
    expect(t.prisma.data).toHaveLength(0);
  });

  it('BP-SESSION-ELEVATE-001 FR-009 / BP-GRANT-REVOKE-001: a platform elevation stops working the moment the operator grant is gone, even inside its 15 minutes', async () => {
    const t = build({ tenantId: null, role: 'platform_operator' });
    await t.ceremony.elevate(t.ctx(), 'PLATFORM_ROLE_GRANT', proof);
    await expect(t.route('issuePlatform')).resolves.toBe(true);
    t.grantLive.value = false;
    await expect(t.route('issuePlatform')).rejects.toMatchObject(REQUIRED);
    await expect(t.route('revokePlatform')).rejects.toMatchObject(REQUIRED);
    // and no new elevation can be obtained without the grant
    await expect(
      t.ceremony.elevate(t.ctx(), 'PLATFORM_ROLE_GRANT', proof),
    ).rejects.toMatchObject(REQUIRED);
  });

  it('BP-SESSION-ELEVATE-001 FR-009: with no lookup wired the verifier honours no stored platform elevation', async () => {
    const t = build({ tenantId: null, role: 'platform_operator' });
    await t.ceremony.elevate(t.ctx(), 'PLATFORM_ROLE_GRANT', proof);
    const bare = build(
      { tenantId: null, role: 'platform_operator' },
      { noOperatorLookup: true },
    );
    bare.prisma.data.push(...t.prisma.data);
    await expect(bare.route('issuePlatform')).rejects.toMatchObject(REQUIRED);
  });

  it('BP-SESSION-ELEVATE-001 FR-009: scope-mismatch and not-operator refusals emit the typed denial signal with a closed reason and no identifiers', async () => {
    const t = build({ tenantId: null, role: 'teacher' });
    await expect(
      t.ceremony.elevate(t.ctx(), 'ROLE_GRANT', proof),
    ).rejects.toMatchObject(REQUIRED);
    await expect(
      t.ceremony.elevate(t.ctx(), 'PLATFORM_ROLE_GRANT', proof),
    ).rejects.toMatchObject(REQUIRED);
    expect(t.signals.emit.mock.calls.map((c) => c[0])).toEqual([
      {
        signal: 'ceremony.denied',
        ceremony: 'ELEVATE',
        reason: 'ELEVATION_SCOPE_MISMATCH',
      },
      {
        signal: 'ceremony.denied',
        ceremony: 'ELEVATE',
        reason: 'ELEVATION_NOT_OPERATOR',
      },
    ]);
  });

  it('BP-SESSION-ELEVATE-001 FR-009: a granted platform elevation writes one control-plane audit fact (actor and purpose only); a tenant elevation writes none', async () => {
    const t = build({ tenantId: null, role: 'platform_operator' });
    await t.ceremony.elevate(t.ctx(), 'PLATFORM_ROLE_GRANT', proof);
    expect(t.audit).toHaveBeenCalledTimes(1);
    expect(t.audit).toHaveBeenCalledWith({
      action: 'access.platform_elevation.granted',
      resource_type: 'session_elevation',
      resource_id: null,
      outcome_code: 'GRANTED',
      actor_id: 'op',
      details: { purpose: 'PLATFORM_ROLE_GRANT' },
    });
    const tenant = build({ tenantId: 't1', role: 'school_administrator' });
    await tenant.ceremony.elevate(tenant.ctx(), 'ROLE_GRANT', proof);
    expect(tenant.audit).not.toHaveBeenCalled();
  });
});
