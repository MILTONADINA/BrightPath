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

  // F0001/F0025: canonical `instructor` (backend APP_ROLES.INSTRUCTOR) was
  // absent from the priority table, so a standalone TVET instructor fell
  // through to HomeRole.student and was shown the student app — a dashboard
  // whose every tile 403s or bounces for them.
  group('primaryHomeRole — canonical TVET instructor', () {
    test(
        'R-F0001: a standalone instructor lands on the instructor home, never '
        'the student app', () {
      expect(primaryHomeRole(['instructor']), HomeRole.instructor);
      expect(primaryHomeRole(['instructor']), isNot(HomeRole.student));
    });

    test('P-F0001: a co-held servable role still wins over the handoff', () {
      // The instructor home is a signpost, not a capability: never take away a
      // home the app can actually serve.
      expect(primaryHomeRole(['instructor', 'admin']), HomeRole.management);
      expect(primaryHomeRole(['instructor', 'teacher']), HomeRole.teacher);
      expect(primaryHomeRole(['instructor', 'nurse']), HomeRole.nurse);
      expect(primaryHomeRole(['instructor', 'parent']), HomeRole.parent);
      expect(primaryHomeRole(['instructor', 'student']), HomeRole.student);
    });

    test(
        'P-F0001: unrecognized and empty roles still fail closed to the '
        'student home', () {
      // The instructor entry must be a real allowlist match, not a new
      // catch-all fallback.
      expect(primaryHomeRole([]), HomeRole.student);
      expect(primaryHomeRole(['instructor_assistant']), HomeRole.student);
      expect(primaryHomeRole(['chief_instructor']), HomeRole.student);
    });

    // GET /auth/roles returns the ASSIGNED set; the backend expands
    // class_teacher -> teacher before evaluating @Roles(...). `class_teacher`
    // matched no priority entry, so a form teacher fell through to the student
    // fallback and opened the app on the student dashboard every login.
    test('REGRESSION: a form teacher lands on the TEACHER home', () {
      expect(primaryHomeRole(['class_teacher']), HomeRole.teacher);
    });

    test('an implied role never outranks a real management role', () {
      expect(
        primaryHomeRole(['class_teacher', 'principal']),
        HomeRole.management,
      );
    });

    test('expansion invents nothing for an unrelated role', () {
      expect(primaryHomeRole(['bursar_assistant']), HomeRole.student);
    });
  });
}
