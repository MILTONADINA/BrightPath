/**
 * INV-AUTHZ-034 — the reviewed registry of portal modules a release profile can
 * admit, and the operation-free shell routes that no profile can remove.
 *
 * WHAT AN ENTRY SAYS. "This screen needs exactly these catalogue operations to
 * render its primary content." It is a fact about the portal's code, not about
 * any release: which profile enables those operations is decided elsewhere and
 * reaches the portal only through release discovery. An entry never enables
 * anything and never names a profile, a requirement row or an owner decision.
 *
 * HOW TO ADD ONE. List the operations the screen calls when it first renders
 * (follow its hooks to their API module, then to the catalogue entry whose
 * binding matches each call). Then add the module's evidence — the portal API
 * source files that make those calls — to
 * `src/tests/lib/release/release-modules.evidence.ts`; the registry test fails
 * when an operation is unknown to the catalogue or is not called by its
 * evidence. A route with no entry is DENIED whenever profile-driven navigation
 * is enabled, so an entry is how a screen becomes eligible, never how it is
 * hidden. Mutations are not entry operations: the server refuses an operation
 * the profile does not enable, and a screen can hide one action with
 * `useReleaseAdmission().admitsOperation(id)`.
 *
 * SCOPE TODAY. Only the screens below are mapped. Every other protected route
 * is denied under profile-driven navigation until it is mapped (and, per
 * `PRODUCT_SPEC` BP-RELEASE-AC-001, until a profile enables its operations).
 */

/** One reviewed unit of release admission. */
export interface ReleaseModule {
  /** Stable kebab-case identifier, unique across the registry. */
  readonly id: string;
  /**
   * Segment-aware route prefixes the module owns: `/a/b` owns `/a/b` and
   * `/a/b/...`, never `/a/bc`. Each prefix is owned by exactly one module.
   */
  readonly routes: readonly string[];
  /**
   * Catalogue operation ids (`http.<Controller>.<handler>`), ALL of which must
   * be enabled. The screen's entry operations. Never empty: an empty list would
   * admit the module under every profile.
   */
  readonly operations: readonly string[];
}

export const RELEASE_MODULES: readonly ReleaseModule[] = [
  {
    // UsersRoles -> useTenantUsers -> admin/dashboard fetchTenantUsersWithRoles
    id: 'users-roles',
    routes: ['/admin/users-roles'],
    operations: ['http.UsersProfilePagesController.list'],
  },
  {
    // SubjectCatalog -> useSubjectsPage + useOptionGroups -> subject-pages
    id: 'subject-catalogue',
    routes: ['/admin/subjects'],
    operations: ['http.SubjectsController.findAll'],
  },
  {
    // ClassesManagement -> useClasses + useGradeLevels + useAcademicYears
    id: 'class-management',
    routes: ['/admin/classes'],
    operations: [
      'http.ClassesController.findAll',
      'http.AcademicGradeLevelsController.findAllGradeLevels',
      'http.AcademicController.findAllYears',
    ],
  },
  {
    // AttendanceTracker -> useAttendance (the records list)
    id: 'attendance-tracker',
    routes: ['/attendance/tracker'],
    operations: ['http.AttendanceController.findAllRecords'],
  },
];

/**
 * Routes that need no operation and stay reachable under every profile and in
 * every discovery state, including "nothing available" and "could not check":
 * static information pages that call no API. Every other route, including the
 * generic dashboard and profile pages, must be declared above.
 */
export const RELEASE_SHELL_ROUTES: readonly string[] = [
  '/help',
  '/terms',
  '/privacy',
];
