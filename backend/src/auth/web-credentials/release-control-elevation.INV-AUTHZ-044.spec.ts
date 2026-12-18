/**
 * ADR-007 Amendment 4 OD-RUNTIME-1 (INV-AUTHZ-044): PLATFORM_RELEASE_CONTROL
 * is a platform purpose (tenant NULL) that is created and honoured only for a
 * principal holding BOTH a live platform-operator grant and a live
 * release-owner grant, through the same password + TOTP ceremony, and is
 * fresh for 5 minutes only (never the general 15).
 */
import { ElevationProofCeremony } from '../web-ceremonies/elevation-proof.helper';
import type { CeremonyContext } from '../web-ceremonies/ceremony-context.helper';
import { unitPrisma } from '../role-grants/role-grants.spec-helper';
import type { Prisma } from '@prisma/client';
import { MfaBindingStore } from '../web-ceremonies/mfa-binding.store';
import { CeremonyBudgetStore } from '../web-ceremonies/ceremony-budget.store';
import { DisabledWebCeremonyProvider } from '../web-ceremonies/ceremony-provider.port';
import { PurposeElevationVerifier } from './purpose-elevation.helper';
import { SessionElevationStore } from './session-elevation.store';
import {
  ELEVATION_PURPOSES,
  ELEVATION_WINDOW_MS,
  PLATFORM_ELEVATION_PURPOSES,
  RELEASE_CONTROL_ELEVATION_WINDOW_MS,
  elevationExpiry,
  evaluateElevation,
  purposeScopeMatches,
} from './session-elevation.policy';

const T0 = Date.UTC(2026, 11, 8, 18);
const PURPOSE = 'PLATFORM_RELEASE_CONTROL' as const;
const proof = { password: 'pw', factorRef: 'f1', code: '123456' };
/** Ruling R1: the one control operation the step-up authorizes. */
const BIND = {
  idempotencyKey: `sha256:${'a'.repeat(64)}`,
  evidenceDigest: `sha256:${'b'.repeat(64)}`,
};

function store() {
  const data: Array<Record<string, unknown>> = [];
  const match = (r: Record<string, unknown>, w: Record<string, unknown>) =>
    Object.entries(w).every(([k, v]) => r[k] === v);
  const session_elevations = {
    updateMany: async (a: {
      where: Record<string, unknown>;
      data: Record<string, unknown>;
    }) => {
      for (const r of data) if (match(r, a.where)) Object.assign(r, a.data);
      return { count: 0 };
    },
    create: async (a: { data: Record<string, unknown> }) => {
      data.push({ revoked_at: null, ...a.data });
      return a.data;
    },
    findFirst: async (a: { where: Record<string, unknown> }) =>
      [...data].reverse().find((r) => match(r, a.where)) ?? null,
  };
  const prisma = unitPrisma();
  jest
    .spyOn(prisma.session_elevations, 'updateMany')
    .mockImplementation(
      jest.fn().mockImplementation(session_elevations.updateMany),
    );
  jest
    .spyOn(prisma.session_elevations, 'create')
    .mockImplementation(
      jest.fn().mockImplementation(session_elevations.create),
    );
  jest
    .spyOn(prisma.session_elevations, 'findFirst')
    .mockImplementation(
      jest.fn().mockImplementation(session_elevations.findFirst),
    );
  jest
    .spyOn(prisma, '$transaction')
    .mockImplementation(
      jest
        .fn()
        .mockImplementation(
          (cb: (tx: Prisma.TransactionClient) => Promise<unknown>) =>
            cb(prisma),
        ),
    );
  return {
    prisma,
    data,
  };
}

function build(grants: {
  operator: boolean;
  owner: boolean | undefined;
  firstSchool?: boolean;
}) {
  let now = T0;
  const prisma = store();
  const elevations = new SessionElevationStore(prisma.prisma);
  const bindings = new MfaBindingStore(prisma.prisma);
  jest.spyOn(bindings, 'active').mockResolvedValue([
    {
      id: 'f1',
      userId: 'op',
      providerFactorId: 'pf1',
      status: 'ACTIVE',
      factorVersion: 1,
      enrolmentSessionId: 's1',
      enrolmentGeneration: 1,
      enrolmentHandleDigest: 'digest',
      enrolmentTenantId: null,
      replacesBindingId: null,
      lastVerifiedStep: null,
      pendingExpiresAt: new Date(T0),
    },
  ]);
  jest.spyOn(bindings, 'recordStep').mockResolvedValue(true);
  const budget = new CeremonyBudgetStore(prisma.prisma, null);
  jest.spyOn(budget, 'reserve').mockResolvedValue('r');
  jest.spyOn(budget, 'fail').mockResolvedValue(undefined);
  jest.spyOn(budget, 'release').mockResolvedValue(undefined);
  const provider = new DisabledWebCeremonyProvider();
  jest.spyOn(provider, 'verifyPassword').mockResolvedValue(true);
  jest.spyOn(provider, 'verifyTotp').mockResolvedValue(true);
  const signals = { emit: jest.fn() };
  const platformOperator = async () => grants.operator;
  const releaseOwner =
    grants.owner === undefined ? undefined : async () => grants.owner === true;
  const firstSchoolProvisioning = jest.fn(
    async () => grants.firstSchool === true,
  );
  const ceremony = new ElevationProofCeremony({
    bindings,
    budget,
    provider,
    elevations,
    signals,
    platformAudit: jest.fn().mockResolvedValue(undefined),
    platformOperator,
    releaseOwner,
    now: () => now,
    firstSchoolProvisioning,
  });
  const verifier = new PurposeElevationVerifier({
    bindings,
    elevations,
    platformOperator,
    releaseOwner,
    now: () => now,
  });
  const ctx: CeremonyContext = {
    userId: 'op',
    tenantId: null,
    sessionId: 's1',
    generation: 1,
    role: 'platform_operator',
    handleDigest: 'digest',
  };
  return {
    ceremony,
    verifier,
    ctx,
    prisma,
    signals,
    firstSchoolProvisioning,
    advance: (ms: number) => (now += ms),
  };
}

describe('PLATFORM_RELEASE_CONTROL (ADR-007 Amendment 4 OD-RUNTIME-1)', () => {
  it('is a closed-catalogue platform purpose bound to tenant NULL', () => {
    expect(ELEVATION_PURPOSES).toContain(PURPOSE);
    expect(PLATFORM_ELEVATION_PURPOSES).toContain(PURPOSE);
    expect(purposeScopeMatches(PURPOSE, null)).toBe(true);
    expect(purposeScopeMatches(PURPOSE, 'tenant-1')).toBe(false);
  });

  it('operator + release owner: elevates and is honoured; expires after 5 minutes', async () => {
    const w = build({ operator: true, owner: true });
    const { expiresAt } = await w.ceremony.elevate(w.ctx, PURPOSE, proof, BIND);
    expect(expiresAt.getTime() - T0).toBe(RELEASE_CONTROL_ELEVATION_WINDOW_MS);
    expect(RELEASE_CONTROL_ELEVATION_WINDOW_MS).toBe(5 * 60 * 1000);
    expect(await w.verifier.isElevated(w.ctx, PURPOSE)).toBe(true);
    w.advance(RELEASE_CONTROL_ELEVATION_WINDOW_MS - 1);
    expect(await w.verifier.isElevated(w.ctx, PURPOSE)).toBe(true);
    w.advance(1);
    expect(await w.verifier.isElevated(w.ctx, PURPOSE)).toBe(false);
  });

  it('satisfies no other platform purpose, and no other purpose satisfies it', async () => {
    const w = build({ operator: true, owner: true });
    await w.ceremony.elevate(w.ctx, PURPOSE, proof, BIND);
    expect(await w.verifier.isElevated(w.ctx, 'PLATFORM_ROLE_GRANT')).toBe(
      false,
    );
    const v = build({ operator: true, owner: true });
    await v.ceremony.elevate(v.ctx, 'PLATFORM_TENANT_LIFECYCLE', proof);
    expect(await v.verifier.isElevated(v.ctx, PURPOSE)).toBe(false);
  });

  it.each([
    ['operator without release owner', { operator: true, owner: false }],
    ['release owner without operator', { operator: false, owner: true }],
    ['no release-owner lookup wired', { operator: true, owner: undefined }],
  ])('%s: the ceremony refuses and writes no elevation', async (_l, g) => {
    const w = build(g);
    await expect(
      w.ceremony.elevate(w.ctx, PURPOSE, proof, BIND),
    ).rejects.toThrow();
    expect(w.prisma.data).toHaveLength(0);
  });

  it('the release-owner grant is re-read at USE time', async () => {
    const grants = { operator: true, owner: true as boolean | undefined };
    const w = build(grants);
    await w.ceremony.elevate(w.ctx, PURPOSE, proof, BIND);
    grants.owner = false;
    expect(await w.verifier.isElevated(w.ctx, PURPOSE)).toBe(false);
  });

  it('ruling R1: the step-up stores the one operation it authorizes', async () => {
    const w = build({ operator: true, owner: true });
    await w.ceremony.elevate(w.ctx, PURPOSE, proof, BIND);
    expect(w.prisma.data).toHaveLength(1);
    expect(w.prisma.data[0]).toMatchObject({
      purpose: PURPOSE,
      tenant_id: null,
      bound_idempotency_key: BIND.idempotencyKey,
      bound_evidence_digest: BIND.evidenceDigest,
    });
  });

  it.each([
    ['no binding', null],
    ['a malformed key', { ...BIND, idempotencyKey: 'not-a-digest' }],
    [
      'a malformed digest',
      { ...BIND, evidenceDigest: `sha256:${'B'.repeat(64)}` },
    ],
  ])(
    'ruling R1: a release-control step-up with %s is refused and writes nothing',
    async (_l, binding) => {
      const w = build({ operator: true, owner: true });
      await expect(
        w.ceremony.elevate(w.ctx, PURPOSE, proof, binding),
      ).rejects.toThrow();
      expect(w.prisma.data).toHaveLength(0);
    },
  );

  it('ruling R1: tenant purposes may not carry a platform binding', async () => {
    const w = build({ operator: true, owner: true });
    await expect(
      w.ceremony.elevate(w.ctx, 'ROLE_GRANT', proof, BIND),
    ).rejects.toThrow();
    expect(w.prisma.data).toHaveLength(0);
    await w.ceremony.elevate(w.ctx, 'PLATFORM_ROLE_GRANT', proof);
    expect(w.prisma.data[0]).toMatchObject({
      bound_idempotency_key: null,
      bound_evidence_digest: null,
    });
  });

  it('v4 invitation step-up stores role-grant digests without a release owner or first-school lifecycle', async () => {
    const w = build({ operator: true, owner: false, firstSchool: false });
    await w.ceremony.elevate(w.ctx, 'PLATFORM_ROLE_GRANT', proof, BIND);
    expect(w.firstSchoolProvisioning).not.toHaveBeenCalled();
    expect(w.prisma.data[0]).toMatchObject({
      purpose: 'PLATFORM_ROLE_GRANT',
      tenant_id: null,
      bound_idempotency_key: BIND.idempotencyKey,
      bound_evidence_digest: BIND.evidenceDigest,
    });
    // INV-SEC-268: stored invitation authority is not a general role grant.
    expect(await w.verifier.isElevated(w.ctx, 'PLATFORM_ROLE_GRANT')).toBe(
      false,
    );
  });

  it('ruling R1: the store refuses a release-control grant without a binding', async () => {
    const prisma = store();
    const elevations = new SessionElevationStore(prisma.prisma);
    await expect(
      elevations.grant(
        { tenantId: null, userId: 'op', sessionId: 's1', sessionGeneration: 1 },
        PURPOSE,
        { id: 'pf1', version: 1 },
        'PASSWORD_TOTP',
        T0,
      ),
    ).rejects.toThrow('binding refused');
    expect(prisma.data).toHaveLength(0);
  });

  it('P2 bound first-school lifecycle elevation is stored but satisfies no other lifecycle operation', async () => {
    const w = build({ operator: true, owner: false, firstSchool: true });
    await w.ceremony.elevate(w.ctx, 'PLATFORM_TENANT_LIFECYCLE', proof, BIND);
    expect(w.firstSchoolProvisioning).toHaveBeenCalledWith('op', T0, BIND);
    expect(w.prisma.data[0]).toMatchObject({
      purpose: 'PLATFORM_TENANT_LIFECYCLE',
      bound_idempotency_key: BIND.idempotencyKey,
      bound_evidence_digest: BIND.evidenceDigest,
    });
    expect(
      await w.verifier.isElevated(w.ctx, 'PLATFORM_TENANT_LIFECYCLE'),
    ).toBe(false);
  });
  it('P2 bound lifecycle elevation after a first school exists is refused without a grant', async () => {
    const w = build({ operator: true, owner: false, firstSchool: false });
    await expect(
      w.ceremony.elevate(w.ctx, 'PLATFORM_TENANT_LIFECYCLE', proof, BIND),
    ).rejects.toThrow();
    expect(w.prisma.data).toHaveLength(0);
  });

  it('a stored expiry beyond the 5-minute window is never honoured', () => {
    const grantedAt = new Date(T0);
    const record = {
      tenantId: null,
      userId: 'op',
      sessionId: 's1',
      sessionGeneration: 1,
      purpose: PURPOSE,
      factorId: 'pf1',
      factorVersion: 1,
      grantedAt,
      expiresAt: new Date(T0 + ELEVATION_WINDOW_MS),
      revokedAt: null,
    };
    const request = {
      tenantId: null,
      userId: 'op',
      sessionId: 's1',
      sessionGeneration: 1,
      purpose: PURPOSE,
      currentFactor: { id: 'pf1', version: 1 },
    };
    expect(
      evaluateElevation(
        record,
        request,
        T0 + RELEASE_CONTROL_ELEVATION_WINDOW_MS,
      ),
    ).toEqual({ elevated: false, reason: 'EXPIRED' });
    expect(elevationExpiry(T0, 'PLATFORM_TENANT_LIFECYCLE').getTime()).toBe(
      T0 + ELEVATION_WINDOW_MS,
    );
  });
});
