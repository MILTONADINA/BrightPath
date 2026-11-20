import {
  ELEVATION_WINDOW_MS,
  elevationExpiry,
  evaluateElevation,
  proofMethodCreatesElevation,
  type ElevationRecord,
  type ElevationRequest,
} from './session-elevation.policy';

const T0 = Date.UTC(2026, 10, 10, 9, 0, 0);
const base: ElevationRecord = {
  tenantId: 't1',
  userId: 'u1',
  sessionId: 's1',
  sessionGeneration: 3,
  purpose: 'ROLE_GRANT',
  factorId: 'f1',
  factorVersion: 2,
  grantedAt: new Date(T0),
  expiresAt: elevationExpiry(T0),
  revokedAt: null,
};
const req: ElevationRequest = {
  tenantId: 't1',
  userId: 'u1',
  sessionId: 's1',
  sessionGeneration: 3,
  purpose: 'ROLE_GRANT',
  currentFactor: { id: 'f1', version: 2 },
};

describe('FR-009 elevation is bounded and purpose-specific', () => {
  it('grants for the exact purpose inside the 15-minute window', () => {
    expect(ELEVATION_WINDOW_MS).toBe(900_000);
    expect(evaluateElevation(base, req, T0)).toEqual({ elevated: true });
    expect(evaluateElevation(base, req, T0 + ELEVATION_WINDOW_MS - 1)).toEqual({
      elevated: true,
    });
  });

  it('expires exactly at the window boundary', () => {
    expect(evaluateElevation(base, req, T0 + ELEVATION_WINDOW_MS)).toEqual({
      elevated: false,
      reason: 'EXPIRED',
    });
  });

  it('a recent factor cannot serve another purpose', () => {
    expect(
      evaluateElevation(base, { ...req, purpose: 'TENANT_LIFECYCLE' }, T0 + 1),
    ).toEqual({
      elevated: false,
      reason: 'WRONG_PURPOSE',
    });
  });

  it('session rotation (new generation) invalidates the elevation', () => {
    expect(
      evaluateElevation(base, { ...req, sessionGeneration: 4 }, T0 + 1),
    ).toEqual({
      elevated: false,
      reason: 'SESSION_ROTATED',
    });
  });

  it('factor removal or replacement invalidates the elevation', () => {
    expect(
      evaluateElevation(base, { ...req, currentFactor: null }, T0 + 1),
    ).toMatchObject({
      reason: 'FACTOR_CHANGED',
    });
    expect(
      evaluateElevation(
        base,
        { ...req, currentFactor: { id: 'f1', version: 3 } },
        T0 + 1,
      ),
    ).toMatchObject({ reason: 'FACTOR_CHANGED' });
  });

  it('another session, user or tenant never reuses the elevation', () => {
    for (const other of [
      { sessionId: 's2' },
      { userId: 'u2' },
      { tenantId: 't2' },
    ]) {
      expect(
        evaluateElevation(base, { ...req, ...other }, T0 + 1),
      ).toMatchObject({
        reason: 'SCOPE_MISMATCH',
      });
    }
  });

  it('revoked or missing elevations deny', () => {
    expect(
      evaluateElevation({ ...base, revokedAt: new Date(T0) }, req, T0 + 1),
    ).toMatchObject({
      reason: 'REVOKED',
    });
    expect(evaluateElevation(null, req, T0)).toMatchObject({ reason: 'NONE' });
  });

  it('a notification acceptance or cached claim never establishes elevation', () => {
    expect(proofMethodCreatesElevation('NOTIFICATION_ACCEPT')).toBe(false);
    expect(proofMethodCreatesElevation('PASSWORD_ONLY')).toBe(false);
    expect(proofMethodCreatesElevation('PASSWORD_TOTP')).toBe(true);
  });
});

describe('BP-SESSION-ELEVATE-001 FR-009 bounded purpose-specific elevation', () => {
  it('BP-SESSION-ELEVATE-001 FR-009: wrong purpose, expiry, rotation, factor removal and notification acceptance never reuse an elevation', () => {
    expect(evaluateElevation(base, req, T0 + ELEVATION_WINDOW_MS - 1)).toEqual({
      elevated: true,
    });
    expect(evaluateElevation(base, req, T0 + ELEVATION_WINDOW_MS)).toEqual({
      elevated: false,
      reason: 'EXPIRED',
    });
    expect(
      evaluateElevation(base, { ...req, purpose: 'TENANT_LIFECYCLE' }, T0 + 1),
    ).toEqual({ elevated: false, reason: 'WRONG_PURPOSE' });
    expect(
      evaluateElevation(base, { ...req, sessionGeneration: 4 }, T0 + 1),
    ).toEqual({ elevated: false, reason: 'SESSION_ROTATED' });
    expect(
      evaluateElevation(base, { ...req, currentFactor: null }, T0 + 1),
    ).toMatchObject({ elevated: false, reason: 'FACTOR_CHANGED' });
    expect(proofMethodCreatesElevation('NOTIFICATION_ACCEPT')).toBe(false);
    expect(proofMethodCreatesElevation('PASSWORD_TOTP')).toBe(true);
  });
});
