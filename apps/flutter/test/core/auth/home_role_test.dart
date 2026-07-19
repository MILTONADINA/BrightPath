import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/auth/home_role.dart';

void main() {
  group('primaryHomeRole', () {
    // R47: fail CLOSED to least-privilege on empty/unrecognized roles (incl. the
    // role-fetch-FAILED case) — the old management fallback was fail-OPEN.
    test('no roles falls back to the least-privileged student home', () {
      expect(primaryHomeRole([]), HomeRole.student);
      expect(primaryHomeRole(['some_unknown_role']), HomeRole.student);
    });

    test('maps each front-line role to its dashboard', () {
      expect(primaryHomeRole(['teacher']), HomeRole.teacher);
      expect(primaryHomeRole(['parent']), HomeRole.parent);
      expect(primaryHomeRole(['student']), HomeRole.student);
      expect(primaryHomeRole(['nurse']), HomeRole.nurse);
      expect(primaryHomeRole(['security_officer']), HomeRole.security);
    });

    test('pins the canonical backend role strings (not just aliases)', () {
      // The backend canonical for the guard role is 'security'; the portal
      // historically assigns the 'security_officer' alias. Both must map to
      // the security home so neither surface drifts.
      expect(primaryHomeRole(['security']), HomeRole.security);
      expect(primaryHomeRole(['security_officer']), HomeRole.security);
      // Other front-line canonical strings, pinned alongside.
      expect(primaryHomeRole(['teacher']), HomeRole.teacher);
      expect(primaryHomeRole(['nurse']), HomeRole.nurse);
      expect(primaryHomeRole(['parent']), HomeRole.parent);
      expect(primaryHomeRole(['student']), HomeRole.student);
    });

    test('maps management roles to the management dashboard', () {
      for (final r in [
        'admin',
        'school_admin',
        'principal',
        'owner',
        'platform_admin',
        'registrar',
        'finance',
      ]) {
        expect(primaryHomeRole([r]), HomeRole.management, reason: r);
      }
    });

    test('hod is treated as a teacher home', () {
      expect(primaryHomeRole(['hod']), HomeRole.teacher);
    });

    test('management outranks a co-held teacher role (principal who teaches)',
        () {
      expect(primaryHomeRole(['teacher', 'principal']), HomeRole.management);
      expect(primaryHomeRole(['principal', 'teacher']), HomeRole.management);
    });

    test('teacher outranks parent when both are held', () {
      expect(primaryHomeRole(['parent', 'teacher']), HomeRole.teacher);
    });

    test('unknown roles fall back to the least-privileged student home', () {
      expect(primaryHomeRole(['some_future_role']), HomeRole.student);
    });
  });
}
