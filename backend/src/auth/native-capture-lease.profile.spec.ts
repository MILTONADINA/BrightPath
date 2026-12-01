import {
  ACCESS_TOKEN_LIFETIME_MS,
  NATIVE_CAPTURE_LEASE_JOURNEYS,
  NATIVE_CAPTURE_LEASE_PROFILE,
  nativeCaptureLeaseMs,
} from './native-capture-lease.profile';
import { issueNativeCaptureLease } from './native-capture-lease.helper';

const GENERATION = '0123456789abcdef0123456789abcdef';
const scope = { userId: 'user-a', tenantId: 'tenant-a' };

describe('ADR-012 O3 / F12: the offline capture lease profile value', () => {
  it('ADR-012 O3: every enabled native journey is bounded by the 1 h access-token lifetime (O2)', () => {
    expect(ACCESS_TOKEN_LIFETIME_MS).toBe(3_600_000);
    for (const journey of NATIVE_CAPTURE_LEASE_JOURNEYS) {
      expect(NATIVE_CAPTURE_LEASE_PROFILE[journey]).toBe(
        ACCESS_TOKEN_LIFETIME_MS,
      );
    }
  });

  it('ADR-012 O3: a bind covering several journeys takes the shortest journey lease', () => {
    expect(nativeCaptureLeaseMs()).toBe(ACCESS_TOKEN_LIFETIME_MS);
    expect(nativeCaptureLeaseMs(['attendance', 'timetable'])).toBe(
      ACCESS_TOKEN_LIFETIME_MS,
    );
  });

  it('ADR-012 F12: the lease a successful bind issues expires exactly one profile length after issue', () => {
    const now = new Date('2026-11-30T08:00:00.000Z');
    const lease = issueNativeCaptureLease({
      scope,
      schoolId: 'school-a',
      generation: GENERATION,
      leaseMs: nativeCaptureLeaseMs(),
      now,
    });
    expect(lease.state).toBe('active');
    expect(lease.expiresAt).toBe('2026-11-30T09:00:00.000Z');
  });

  it('ADR-012 F12: a profile with no approved length issues an unavailable lease (deny by default)', () => {
    const lease = issueNativeCaptureLease({
      scope,
      schoolId: 'school-a',
      generation: GENERATION,
      leaseMs: 0,
      now: new Date('2026-11-30T08:00:00.000Z'),
    });
    expect(lease.state).toBe('unavailable');
    expect(lease.expiresAt).toBeNull();
  });
});
