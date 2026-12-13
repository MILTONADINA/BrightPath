import { PurposeElevationVerifier } from './purpose-elevation.helper';
import {
  evaluateElevation,
  type ElevationRecord,
  type ElevationRequest,
} from './session-elevation.policy';
import type { FactorBindingRow } from '../web-ceremonies/mfa-binding.store';

const now = Date.UTC(2026, 11, 13);
const context = {
  userId: 'user-1',
  tenantId: 'tenant-1',
  role: 'admin',
  sessionId: 'session-1',
  generation: 1,
  handleDigest: 'handle-digest-1',
  // Even provider-authenticated claims cannot substitute for a server elevation.
  aal: 'aal2',
  amr: [{ method: 'totp', timestamp: now / 1000 }],
};
const factor: FactorBindingRow = {
  id: 'binding-1',
  userId: context.userId,
  providerFactorId: 'factor-1',
  status: 'ACTIVE',
  factorVersion: 1,
  enrolmentSessionId: null,
  enrolmentGeneration: null,
  enrolmentHandleDigest: null,
  enrolmentTenantId: null,
  replacesBindingId: null,
  lastVerifiedStep: null,
  pendingExpiresAt: null,
};
const valid: ElevationRecord = {
  tenantId: context.tenantId,
  userId: context.userId,
  sessionId: context.sessionId,
  sessionGeneration: context.generation,
  purpose: 'ROLE_GRANT',
  factorId: factor.providerFactorId,
  factorVersion: factor.factorVersion,
  grantedAt: new Date(now - 1000),
  expiresAt: new Date(now + 60_000),
  revokedAt: null,
};

function verifier(row: ElevationRecord | null) {
  const decide = jest.fn((request: ElevationRequest, at: number) =>
    Promise.resolve(evaluateElevation(row, request, at)),
  );
  return {
    decide,
    policy: new PurposeElevationVerifier({
      bindings: { active: async () => [factor] },
      elevations: { decide },
      now: () => now,
    }),
  };
}

describe('SEC-064 provider MFA level creates no operation authority', () => {
  it('refuses provider aal2/TOTP claims twice without a backend elevation', async () => {
    const { policy, decide } = verifier(null);
    for (let attempt = 0; attempt < 2; attempt++) {
      await expect(policy.isElevated(context, 'ROLE_GRANT')).resolves.toBe(
        false,
      );
    }
    expect(decide).toHaveBeenCalledTimes(2);
    expect(decide).toHaveBeenLastCalledWith(
      {
        tenantId: context.tenantId,
        userId: context.userId,
        sessionId: context.sessionId,
        sessionGeneration: context.generation,
        purpose: 'ROLE_GRANT',
        currentFactor: { id: factor.providerFactorId, version: 1 },
      },
      now,
    );
  });

  it('admits the exact server elevation but never reuses it for another operation', async () => {
    const { policy } = verifier(valid);
    await expect(policy.isElevated(context, 'ROLE_GRANT')).resolves.toBe(true);
    await expect(policy.isElevated(context, 'TENANT_LIFECYCLE')).resolves.toBe(
      false,
    );
  });

  it.each([
    { ...valid, expiresAt: new Date(now) },
    { ...valid, sessionId: 'other-session' },
    { ...valid, sessionGeneration: 2 },
    { ...valid, factorVersion: 2 },
    { ...valid, revokedAt: new Date(now) },
  ])(
    'provider aal2 cannot repair stale or mismatched backend proof %#',
    async (row) => {
      await expect(
        verifier(row).policy.isElevated(context, 'ROLE_GRANT'),
      ).resolves.toBe(false);
    },
  );
});
