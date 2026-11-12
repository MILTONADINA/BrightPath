import {
  canReadOfflineTable,
  STUDENT_ROSTER_ROLES,
  STAFF_ROSTER_ROLES,
} from './sync-offline-authz';
import { ALLOWED_SYNC_TABLES } from './sync-helper.service';
import {
  assertSyncOfflinePackAdmitted,
  assertSyncReplayAdmitted,
  syncReplayAdmitted,
  SYNC_RECORD_OPERATION_IDS,
} from './sync-offline-admission.helper';
import {
  FIRST_SCHOOL_PORTAL_V1_OFFLINE_BOUNDARY,
  OfflineBoundaryProfile,
} from '../common/graph-offline-boundaries-policy.helper';
import { nativeOfflineOperationIds } from '../common/graph-offline-boundaries-journeys.helper';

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

describe('feature 27 FR-003/FR-005: native offline admission of sync record types', () => {
  const disabled = (fn: () => void): string | undefined => {
    try {
      fn();
      return undefined;
    } catch (e) {
      return (e as { response?: { code?: string } }).response?.code;
    }
  };

  it('primitive: BP-NATIVE-OFFLINE-BOUNDARY-AC-001: Flutter installation cannot enable every offline route', () => {
    // Installed app, compiled FIRST_SCHOOL_PORTAL_V1 profile: no native
    // operation is admitted, so no allowlisted record type replays and the
    // offline pack is unavailable. Installing a client is not an input here.
    const v1 = FIRST_SCHOOL_PORTAL_V1_OFFLINE_BOUNDARY;
    expect(nativeOfflineOperationIds(v1)).toEqual([]);
    for (const table of ALLOWED_SYNC_TABLES) {
      expect(syncReplayAdmitted(table, v1)).toBe(false);
      expect(disabled(() => assertSyncReplayAdmitted(table, v1))).toBe(
        'RELEASE.OPERATION.DISABLED',
      );
    }
    expect(disabled(() => assertSyncOfflinePackAdmitted(v1))).toBe(
      'RELEASE.OPERATION.DISABLED',
    );

    // A profile whose exact evidence proves attendance capture/commit offline
    // and admits a payment settlement separately (online, provider effect).
    const attendanceOnly: OfflineBoundaryProfile = {
      ...v1,
      nativeOperations: [
        { catalogueOperationId: 'attendance.capture.commit', offline: true, effectfulProvider: false },
        { catalogueOperationId: 'payment.settlement.initiate', offline: false, effectfulProvider: true },
      ],
    };
    // Attendance queues an allowlisted operation record...
    expect(syncReplayAdmitted('attendance_records', attendanceOnly)).toBe(true);
    expect(() => assertSyncReplayAdmitted('attendance_records', attendanceOnly)).not.toThrow();
    // ...and installing the app enables no other offline route.
    const enabled = ALLOWED_SYNC_TABLES.filter((t) => syncReplayAdmitted(t, attendanceOnly));
    expect(enabled).toEqual(['attendance_records']);
    // The settlement operation is never an offline replay target: no record
    // type maps to it and it is not in the offline operation set.
    expect(Object.values(SYNC_RECORD_OPERATION_IDS)).not.toContain('payment.settlement.initiate');
    expect(nativeOfflineOperationIds(attendanceOnly)).toEqual(['attendance.capture.commit']);

    // Attendance admitted online only (no offline evidence) is not queued.
    const onlineOnly: OfflineBoundaryProfile = {
      ...v1,
      nativeOperations: [
        { catalogueOperationId: 'attendance.capture.commit', offline: false, effectfulProvider: false },
      ],
    };
    expect(syncReplayAdmitted('attendance_records', onlineOnly)).toBe(false);
    // Unmapped or prototype-key record types are never admitted.
    for (const t of ['messages', 'payments', 'constructor', '__proto__', 'hasOwnProperty']) {
      expect(syncReplayAdmitted(t, attendanceOnly)).toBe(false);
    }
  });
});
