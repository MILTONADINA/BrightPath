/// Role implications, mirrored from the backend.
///
/// The backend expands a small, explicit set of role implications before it
/// evaluates `@Roles(...)` — `backend/src/auth/app-roles.ts` ROLE_IMPLICATIONS
/// and `expandRoleImplications`. `GET /auth/roles` returns the roles a tenant
/// ACTUALLY granted, unexpanded, so a form teacher's session carries
/// `class_teacher` and nothing else.
///
/// The native app authorized on that raw list. The string `class_teacher`
/// appeared nowhere in `apps/flutter/lib`, so a form teacher:
///   * was redirected away from `/attendance`, `/attendance/mark` and
///     `/grades/entry` — the two workflows the app exists for — even though the
///     backend would have accepted every one of those requests; and
///   * fell through `primaryHomeRole`'s priority list to the fallback and
///     landed on the STUDENT dashboard on login.
///
/// Mirroring the map once, here, is what keeps the two surfaces from drifting
/// again: both authorization sites expand through this function rather than
/// hand-patching their own lists.
///
/// Keep this tiny, explicit and acyclic, for the same reason the backend does:
/// every entry widens real access, so add one only when the implied role is a
/// strict capability subset of the implying role.
const _roleImplications = <String, List<String>>{
  'class_teacher': ['teacher'],
};

/// Exact aliases normalized by backend `normalizeRole` before route checks.
const _roleAliases = <String, String>{
  'school_admin': 'admin',
  'school_owner': 'owner',
  'university_bursar': 'bursar',
  'finance_officer': 'finance',
  'accountant': 'finance',
  'head_of_department': 'hod',
  'super_admin': 'platform_admin',
  'headmaster': 'principal',
  'headmistress': 'principal',
  'head_teacher': 'principal',
};

/// Expand assigned roles with everything they imply.
///
/// Order-stable (assigned roles first) and de-duplicated, and resolves chains
/// through a worklist so a future multi-level entry cannot half-apply — the
/// same contract as the backend's `expandRoleImplications`.
///
/// For ROUTE authorization only. Anything that evaluates a per-role policy must
/// keep using the assigned set, or an implied role becomes a loophole around an
/// explicit per-role deny.
List<String> expandRoleImplications(List<String> roles) {
  final expanded = <String>[];
  final seen = <String>{};
  final queue = <String>[
    for (final raw in roles)
      _roleAliases[raw.toLowerCase().trim()] ?? raw.toLowerCase().trim(),
  ];

  while (queue.isNotEmpty) {
    final role = queue.removeAt(0);
    if (!seen.add(role)) continue;
    expanded.add(role);
    queue.addAll(_roleImplications[role] ?? const <String>[]);
  }
  return expanded;
}
