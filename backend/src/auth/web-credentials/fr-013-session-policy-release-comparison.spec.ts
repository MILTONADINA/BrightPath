import {
  assertBffSessionPolicy,
  BffSessionPolicyDriftError,
  compareBffSessionPolicy,
  isPastSessionBoundary,
  OPS_KEYS_001_SESSION_POLICY,
  type BffSessionPolicyField,
} from './bff-session-policy';
import { BffConfigError } from '../bff-config.helper';
import { createBffWebSessionRuntime } from '../bff-web-session.runtime';

const FIELDS: BffSessionPolicyField[] = [
  'idleMs',
  'absoluteMs',
  'loginAttemptMs',
  'refreshAttemptMs',
  'providerTimeoutMs',
];

describe('FR-013 altered session limits fail the release comparison at the exact boundary', () => {
  it('pins the OPS-KEYS-001 provisional values', () => {
    expect(OPS_KEYS_001_SESSION_POLICY).toEqual({
      idleMs: 3_600_000,
      absoluteMs: 43_200_000,
      loginAttemptMs: 300_000,
      refreshAttemptMs: 30_000,
      providerTimeoutMs: 10_000,
    });
    expect(Object.isFrozen(OPS_KEYS_001_SESSION_POLICY)).toBe(true);
  });

  it.each(FIELDS)(
    '%s passes at the approved value and fails one unit above it',
    (field) => {
      const exact = { ...OPS_KEYS_001_SESSION_POLICY };
      expect(compareBffSessionPolicy(exact)).toEqual([]);
      const longer = {
        ...OPS_KEYS_001_SESSION_POLICY,
        [field]: OPS_KEYS_001_SESSION_POLICY[field] + 1,
      };
      expect(compareBffSessionPolicy(longer)).toEqual([
        expect.objectContaining({ field, reason: 'LONGER_THAN_APPROVED' }),
      ]);
      expect(() => assertBffSessionPolicy(longer)).toThrow(
        BffSessionPolicyDriftError,
      );
    },
  );

  it.each(FIELDS)(
    '%s may be shortened but never zero, negative or fractional',
    (field) => {
      const shorter = {
        ...OPS_KEYS_001_SESSION_POLICY,
        [field]: OPS_KEYS_001_SESSION_POLICY[field] - 1,
      };
      expect(compareBffSessionPolicy(shorter)).toEqual([]);
      for (const bad of [0, -1, 1.5, Number.NaN]) {
        expect(
          compareBffSessionPolicy({
            ...OPS_KEYS_001_SESSION_POLICY,
            [field]: bad,
          }),
        ).toEqual([expect.objectContaining({ field, reason: 'INVALID' })]);
      }
    },
  );

  it('evaluates expiry exactly at the boundary for skew 0 and a configured skew', () => {
    const deadline = 1_000_000;
    expect(isPastSessionBoundary(deadline, deadline - 1, 0)).toBe(false);
    expect(isPastSessionBoundary(deadline, deadline, 0)).toBe(true);
    expect(isPastSessionBoundary(deadline, deadline + 4_999, 5_000)).toBe(
      false,
    );
    expect(isPastSessionBoundary(deadline, deadline + 5_000, 5_000)).toBe(true);
    // Invalid inputs fail closed (treated as expired).
    expect(isPastSessionBoundary(Number.NaN, deadline, 0)).toBe(true);
    expect(isPastSessionBoundary(deadline, deadline - 10, -1)).toBe(true);
  });

  it('the runtime refuses to boot with an idle or absolute lifetime longer than approved', () => {
    const config = {
      enabled: true,
      lifetime: { idleSeconds: 3601, absoluteSeconds: 43_200 },
      keys: { activeKeyId: 'k1', versions: [] },
    };
    expect(() =>
      createBffWebSessionRuntime(
        config,
        {},
        { $queryRaw: jest.fn() } as never,
        {
          validateProviderAccessToken: jest.fn(),
        },
      ),
    ).toThrow(BffConfigError);
  });
});

describe('BP-SESSION-REFRESH-001 FR-013 server session policy', () => {
  it('BP-SESSION-REFRESH-001 FR-013: OPS-KEYS-001 limits hold, an altered limit fails the comparison and expiry is exact at the boundary and skew', () => {
    expect(OPS_KEYS_001_SESSION_POLICY).toEqual({
      idleMs: 3_600_000,
      absoluteMs: 43_200_000,
      loginAttemptMs: 300_000,
      refreshAttemptMs: 30_000,
      providerTimeoutMs: 10_000,
    });
    expect(compareBffSessionPolicy({ ...OPS_KEYS_001_SESSION_POLICY })).toEqual(
      [],
    );
    for (const field of FIELDS) {
      const altered = {
        ...OPS_KEYS_001_SESSION_POLICY,
        [field]: OPS_KEYS_001_SESSION_POLICY[field] + 1,
      };
      expect(compareBffSessionPolicy(altered)).toEqual([
        expect.objectContaining({ field, reason: 'LONGER_THAN_APPROVED' }),
      ]);
      expect(() => assertBffSessionPolicy(altered)).toThrow(
        BffSessionPolicyDriftError,
      );
    }
    expect(isPastSessionBoundary(1000, 999, 0)).toBe(false);
    expect(isPastSessionBoundary(1000, 1000, 0)).toBe(true);
    expect(isPastSessionBoundary(1000, 5999, 5000)).toBe(false);
    expect(isPastSessionBoundary(1000, 6000, 5000)).toBe(true);
  });
});
