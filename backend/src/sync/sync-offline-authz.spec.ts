import { DomainException as F25DomainException } from '../common/errors/domain.exception';
import { ErrorCode as F25ErrorCode } from '../common/errors/error-codes';
import {
  classifyFiltered as f25Classify,
  filterException as f25Filter,
} from '../common/filters/error-envelope.fixture';
import * as f25Policy from '../common/graph-native-offline-journeys-policy-helper';
import {
  canReadOfflineTable,
  STUDENT_ROSTER_ROLES,
  STAFF_ROSTER_ROLES,
} from './sync-offline-authz';

describe('canReadOfflineTable', () => {
  it('allows non-roster tables for any caller', () => {
    expect(canReadOfflineTable('classes', [])).toBe(true);
    expect(canReadOfflineTable('subjects', ['student'])).toBe(true);
  });

  it('gates the students roster to STUDENT_ROSTER_ROLES', () => {
    for (const role of STUDENT_ROSTER_ROLES) {
      expect(canReadOfflineTable('students', [role])).toBe(true);
    }
    expect(canReadOfflineTable('students', ['student'])).toBe(false);
    expect(canReadOfflineTable('students', ['parent'])).toBe(false);
    expect(canReadOfflineTable('students', [])).toBe(false);
  });

  it('preserves implied teacher access for an assigned class_teacher', () => {
    expect(canReadOfflineTable('students', ['class_teacher'])).toBe(true);
    // Role implication must not widen the admin-only staff directory.
    expect(canReadOfflineTable('staff', ['class_teacher'])).toBe(false);
  });

  it('gates the staff directory to STAFF_ROSTER_ROLES (admin only)', () => {
    for (const role of STAFF_ROSTER_ROLES) {
      expect(canReadOfflineTable('staff', [role])).toBe(true);
    }
    // Teacher can read students but NOT staff.
    expect(canReadOfflineTable('staff', ['teacher'])).toBe(false);
    expect(canReadOfflineTable('staff', ['student'])).toBe(false);
    expect(canReadOfflineTable('staff', [])).toBe(false);
  });
});

describe('feature 25 native offline journeys anchors', () => {
  it('primitive: BP-BLUEPRINT-0364-R01-AC-001: Unauthorized, revoked, disabled, unsupported-version and provider-degraded responses render', () => {
    const states = [
      F25ErrorCode.AUTH_SESSION_EXPIRED,
      F25ErrorCode.AUTH_ACCESS_REVOKED,
      F25ErrorCode.RELEASE_OPERATION_DISABLED,
      F25ErrorCode.APP_VERSION_UNSUPPORTED,
      F25ErrorCode.PROVIDER_SERVICE_DEGRADED,
    ].map((code) =>
      f25Policy.sideStateFor(f25Classify(f25Filter(new F25DomainException(code, 'x')))),
    );
    expect(new Set(states).size).toBe(5);
    expect(states).not.toContain(null);
  });
});
