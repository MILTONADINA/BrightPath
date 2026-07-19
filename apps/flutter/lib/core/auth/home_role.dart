/// Maps a user's raw role strings to the single dashboard "home" they should
/// land on. A user may hold several roles (e.g. a principal who also teaches);
/// the home view reflects their primary daily function, chosen by the priority
/// order below. This is pure logic with no Flutter dependency so it is unit
/// testable in isolation.
library;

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
  for (final (role, home) in _priority) {
    if (roles.contains(role)) return home;
  }
  return HomeRole.student;
}
