/**
 * INV-AUTHZ-034 — the evidence behind each release module's operations.
 *
 * Maps a module id to the portal source files (relative to `src/`) that make
 * the API calls the module's operations name. The registry test requires every
 * operation to be called, by verb and path, from one of these files, so an
 * entry cannot name an operation its screen does not use. Adding a module to
 * `lib/release/release-modules.ts` without adding its evidence here fails the
 * registry test.
 */
export const RELEASE_MODULE_EVIDENCE: Readonly<Record<string, readonly string[]>> = {
  'users-roles': ['lib/api/admin/dashboard.ts'],
  'subject-catalogue': ['lib/api/subject-pages.ts'],
  'class-management': [
    'hooks/useClasses.ts',
    'hooks/useGradeLevels.ts',
    'hooks/useAcademicData/academic-years.ts',
  ],
  'attendance-tracker': ['hooks/useAttendance.ts'],
};
