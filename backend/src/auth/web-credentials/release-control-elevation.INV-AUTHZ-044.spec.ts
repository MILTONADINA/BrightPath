/**
 * ADR-007 Amendment 4 OD-RUNTIME-1 (INV-AUTHZ-044): PLATFORM_RELEASE_CONTROL
 * is a platform purpose (tenant NULL) that is created and honoured only for a
 * principal holding BOTH a live platform-operator grant and a live
 * release-owner grant, through the same password + TOTP ceremony, and is
 * fresh for 5 minutes only (never the general 15).
 */
import { ElevationProofCeremony } from '../web-ceremonies/elevation-proof.helper';
import type { CeremonyContext } from '../web-ceremonies/ceremony-context.helper';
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
  const tx = { session_elevations };
  return {
    ...tx,
    data,
    $transaction: async (cb: (t: typeof tx) => unknown) => cb(tx),
  };
}

function build(grants: { operator: boolean; owner: boolean | undefined }) {
  let now = T0;
  const prisma = store();
  const elevations = new SessionElevationStore(prisma as never);
  const bindings = {
    active: async () => [
      { id: 'f1', providerFactorId: 'pf1', factorVersion: 1 },
    ],
    recordStep: jest.fn().mockResolvedValue(true),
  };
  const signals = { emit: jest.fn() };
  const platformOperator = async () => grants.operator;
  const releaseOwner =
    grants.owner === undefined ? undefined : async () => grants.owner === true;
  const ceremony = new ElevationProofCeremony({
    bindings: bindings as never,
    budget: {
      reserve: jest.fn().mockResolvedValue('r'),
      fail: jest.fn(),
      release: jest.fn(),
    } as never,
    provider: {
      verifyPassword: async () => true,
      verifyTotp: async () => true,
    } as never,
    elevations,
    signals: signals as never,
    platformAudit: jest.fn().mockResolvedValue(undefined),
    platformOperator,
    releaseOwner,
    now: () => now,
  });
  const verifier = new PurposeElevationVerifier({
    bindings,
    elevations,
    platformOperator,
    releaseOwner,
    now: () => now,
  });
  const ctx = {
    userId: 'op',
    tenantId: null,
    sessionId: 's1',
    generation: 1,
  } as unknown as CeremonyContext;
  return {
    ceremony,
    verifier,
    ctx,
    prisma,
    signals,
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

  it('ruling R1: no other purpose may carry a binding', async () => {
    const w = build({ operator: true, owner: true });
    await expect(
      w.ceremony.elevate(w.ctx, 'PLATFORM_ROLE_GRANT', proof, BIND),
    ).rejects.toThrow();
    expect(w.prisma.data).toHaveLength(0);
    await w.ceremony.elevate(w.ctx, 'PLATFORM_ROLE_GRANT', proof);
    expect(w.prisma.data[0]).toMatchObject({
      bound_idempotency_key: null,
      bound_evidence_digest: null,
    });
  });

  it('ruling R1: the store refuses a release-control grant without a binding', async () => {
    const prisma = store();
    const elevations = new SessionElevationStore(prisma as never);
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
