/// Maps a user's raw role strings to the single dashboard "home" they should
/// land on. A user may hold several roles (e.g. a principal who also teaches);
/// the home view reflects their primary daily function, chosen by the priority
/// order below. This is pure logic with no Flutter dependency so it is unit
/// testable in isolation.
library;

import 'role_implications.dart';

/// The distinct home dashboards the native app renders.
enum HomeRole {
  /// School/platform management (admin, principal, owner, …) — operational
  /// stats dashboard.
  management,
  teacher,
  nurse,
  security,
  parent,
  student,

  /// TVET instructional staff (`instructor`). The backend authorizes this role
  /// for its own workflows (`GET /tvet/instructor/units`,
  /// `/tvet/instructor/pending-assessments`, competency assessments, attachment
  /// logbooks) but the native app has NO TVET screens yet, and the online
  /// attendance/grades/timetable controllers do NOT grant `instructor`
  /// (`@Roles(ADMIN, TEACHER)`), so neither the student nor the teacher
  /// dashboard is a truthful home for them. This home is an explicit handoff to
  /// the surface that does serve the role, instead of silently presenting an
  /// end-user dashboard whose every tile 403s or bounces back to `/home`.
  instructor,
}

/// Role strings, highest home-priority first. The first role the user holds in
/// this list wins. Management roles outrank front-line roles so a principal who
/// also carries a `teacher` row still lands on the management dashboard.
const _priority = <(String, HomeRole)>[
  ('platform_admin', HomeRole.management),
  ('owner', HomeRole.management),
  ('admin', HomeRole.management),
  ('school_admin', HomeRole.management),
  ('principal', HomeRole.management),
  ('registrar', HomeRole.management),
  ('exam_officer', HomeRole.management),
  ('finance', HomeRole.management),
  ('librarian', HomeRole.management),
  ('counselor', HomeRole.management),
  ('hod', HomeRole.teacher),
  ('teacher', HomeRole.teacher),
  ('nurse', HomeRole.nurse),
  // Backend canonical is 'security'; the portal historically assigns
  // 'security_officer' — accept both so either maps to the security home.
  ('security', HomeRole.security),
  ('security_officer', HomeRole.security),
  ('parent', HomeRole.parent),
  ('student', HomeRole.student),
  // Canonical TVET `instructor` (backend APP_ROLES.INSTRUCTOR). Ranked LAST on
  // purpose: [HomeRole.instructor] is a handoff, not a capability, so any role
  // this app can actually serve — including parent/student — must keep winning
  // for a multi-role user. A STANDALONE instructor holds none of the above and
  // therefore lands here instead of falling through to the student dashboard.
  ('instructor', HomeRole.instructor),
];

/// Returns the [HomeRole] the user should see, given their [roles].
///
/// Falls back to the LEAST-privileged [HomeRole.student] when the user holds no
/// recognized role — including the role-fetch-FAILED case (empty roles). The
/// previous fallback of [HomeRole.management] was fail-OPEN: a transient role
/// lookup failure dropped the user onto the admin/management dashboard. Failing
/// closed to the student view shows only own-scoped data (backend RBAC still
/// enforces every request) until roles resolve.
HomeRole primaryHomeRole(List<String> roles) {
  // Expand first: a form teacher holds only `class_teacher`, which appears in
  // no priority entry, so the raw list fell through to the student fallback and
  // dropped them on the student dashboard at every login.
  final expanded = expandRoleImplications(roles);
  for (final (role, home) in _priority) {
    if (expanded.contains(role)) return home;
  }
  return HomeRole.student;
}
