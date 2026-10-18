import { ForbiddenException } from '@nestjs/common';
import { assertSyncUpsertAuthorized } from './sync-upsert-authz';
import { expandSyncRoles } from './sync-role-expansion.helper';

/**
 * RolesGuard puts the ASSIGNED, unexpanded roles on `request.userRoles` while
 * authorizing the ROUTE against the expanded set. The per-table sync gate
 * matched the assigned set, so a `class_teacher` passed
 * `@Roles(...SYNC_WRITE_ROLES)` on POST /sync/record/attendance_records — the
 * list contains CLASS_TEACHER — and was then 403'd by
 * `UPSERT_ROLE_MAP.attendance_records = ['admin','teacher']`, for a register
 * the ONLINE endpoint accepts from the same teacher.
 *
 * Offline that 403 is not a rejected request the user can see: it dead-letters
 * the queued register.
 */
describe('assertSyncUpsertAuthorized', () => {
  it('REGRESSION: a form teacher may push an attendance register', () => {
    expect(() =>
      assertSyncUpsertAuthorized('attendance_records', ['class_teacher']),
    ).not.toThrow();
  });

  it('still admits an ordinary teacher and an admin', () => {
    expect(() =>
      assertSyncUpsertAuthorized('attendance_records', ['teacher']),
    ).not.toThrow();
    expect(() =>
      assertSyncUpsertAuthorized('attendance_records', ['admin']),
    ).not.toThrow();
  });

  it('admits a tutorial assistant offline exactly as the online attendance route does', () => {
    expect(() =>
      assertSyncUpsertAuthorized('attendance_records', ['tutorial_assistant']),
    ).not.toThrow();
  });

  it('does NOT widen the gate to unrelated roles', () => {
    // The expansion is one entry (class_teacher -> teacher), not a bypass.
    for (const role of ['nurse', 'security', 'parent', 'bursar']) {
      expect(() =>
        assertSyncUpsertAuthorized('attendance_records', [role]),
      ).toThrow(ForbiddenException);
    }
  });

  it('keeps clinic_visits closed to a teacher of any kind', () => {
    expect(() =>
      assertSyncUpsertAuthorized('clinic_visits', ['class_teacher']),
    ).toThrow(ForbiddenException);
    expect(() =>
      assertSyncUpsertAuthorized('clinic_visits', ['teacher']),
    ).toThrow(ForbiddenException);
  });

  it('leaves tables outside the map alone (grades self-authorizes)', () => {
    expect(() => assertSyncUpsertAuthorized('grades', ['nurse'])).not.toThrow();
  });

  it('refuses an empty role set', () => {
    expect(() => assertSyncUpsertAuthorized('attendance_records', [])).toThrow(
      ForbiddenException,
    );
    expect(() =>
      assertSyncUpsertAuthorized('attendance_records', undefined),
    ).toThrow(ForbiddenException);
  });
});

describe('expandSyncRoles', () => {
  it('adds the implied role and keeps the assigned one', () => {
    expect(expandSyncRoles(['class_teacher'])).toEqual(
      expect.arrayContaining(['class_teacher', 'teacher']),
    );
  });

  it('preserves an unrecognised role rather than dropping it', () => {
    // Dropping it could NARROW an existing grant on a per-table map keyed by
    // plain strings.
    expect(expandSyncRoles(['some_future_role'])).toContain('some_future_role');
  });

  it('de-duplicates when both roles are already assigned', () => {
    const out = expandSyncRoles(['class_teacher', 'teacher']);
    expect(out.filter((r) => r === 'teacher')).toHaveLength(1);
  });

  it('is empty for no roles', () => {
    expect(expandSyncRoles(undefined)).toEqual([]);
    expect(expandSyncRoles([])).toEqual([]);
  });
});
