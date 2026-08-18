/**
 * Application Roles - Single Source of Truth
 *
 * This module defines ALL valid roles across the BrightPath platform.
 * Based on East African (Kenya, Uganda, Tanzania) education structure.
 *
 * ROLE HIERARCHY:
 * - Lower level number = higher authority
 * - Higher authority can manage lower authority roles
 *
 * Categories:
 * - Platform (0-9): System-wide roles
 * - Governance (10-14): Owners, organization admins
 * - Leadership (15-29): Principals, VCs, Deans, Deputies
 * - Management (30-39): HODs, Bursars, Exam Officers
 * - Staff (40-59): Teachers, Lecturers, Support Staff
 * - Users (60-100): Parents, Students
 */

/**
 * All valid application roles
 */
export const APP_ROLES = {
  // ============================================
  // PLATFORM ROLES (Level 0-9)
  // ============================================
  VENDOR: 'vendor', // Platform vendor (metrics access, no school data)
  PLATFORM_ADMIN: 'platform_admin', // Full platform management

  // ============================================
  // GOVERNANCE ROLES (Level 10-14)
  // ============================================
  OWNER: 'owner', // Tenant owner
  SCHOOL_OWNER: 'school_owner', // School/institution owner (alias)
  ORG_ADMIN: 'org_admin', // Organization-level admin (school groups)

  // ============================================
  // SECONDARY SCHOOL LEADERSHIP (Level 15-29)
  // ============================================
  PRINCIPAL: 'principal', // Head Teacher / Headmaster
  DEPUTY_PRINCIPAL: 'deputy_principal', // Deputy Head - Administration
  DEPUTY_ACADEMICS: 'deputy_academics', // Deputy Head - Academics
  DIRECTOR_OF_STUDIES: 'director_of_studies', // DOS - Academic planning
  SENIOR_MASTER: 'senior_master', // Discipline, student welfare

  // ============================================
  // UNIVERSITY LEADERSHIP (Level 12-20)
  // ============================================
  VICE_CHANCELLOR: 'vice_chancellor', // VC - Chief executive
  DEPUTY_VICE_CHANCELLOR: 'deputy_vice_chancellor', // DVC
  REGISTRAR: 'registrar', // Chief administrator
  UNIVERSITY_BURSAR: 'university_bursar', // CFO
  DEAN: 'dean', // Dean of Faculty/College
  ASSOCIATE_DEAN: 'associate_dean', // Deputy to Dean

  // ============================================
  // TVET LEADERSHIP (Level 15-20)
  // ============================================
  TVET_PRINCIPAL: 'tvet_principal',
  TVET_DEPUTY: 'tvet_deputy',
  TVET_REGISTRAR: 'tvet_registrar',

  // ============================================
  // DEPARTMENT MANAGEMENT (Level 28-39)
  // ============================================
  HOD: 'hod', // Head of Department
  HOD_TVET: 'hod_tvet', // Head of Trade/Department (TVET)
  DEPARTMENT_CHAIR: 'department_chair', // University department head
  PROGRAM_COORDINATOR: 'program_coordinator',
  GAMES_MASTER: 'games_master',
  DISCIPLINE_MASTER: 'discipline_master',
  INDUSTRIAL_LIAISON: 'industrial_liaison',
  ATTACHMENT_COORDINATOR: 'attachment_coordinator',

  // ============================================
  // ADMINISTRATIVE STAFF (Level 35-40)
  // ============================================
  ADMIN: 'admin', // School administrator / Secretary
  SCHOOL_ADMIN: 'school_admin', // Alias for admin
  BURSAR: 'bursar', // Finance Officer
  FINANCE: 'finance', // Finance role (alias for bursar)
  EXAM_OFFICER: 'exam_officer',

  // ============================================
  // TEACHING STAFF (Level 40-50)
  // ============================================
  CLASS_TEACHER: 'class_teacher', // Form teacher
  TEACHER: 'teacher', // Subject teacher

  // University Academic Staff
  PROFESSOR: 'professor',
  ASSOCIATE_PROFESSOR: 'associate_professor',
  SENIOR_LECTURER: 'senior_lecturer',
  LECTURER: 'lecturer',
  ASSISTANT_LECTURER: 'assistant_lecturer',
  TUTORIAL_ASSISTANT: 'tutorial_assistant',
  ACADEMIC_ADVISOR: 'academic_advisor',
  RESEARCH_ASSISTANT: 'research_assistant',

  // TVET Instructional Staff
  CHIEF_INSTRUCTOR: 'chief_instructor',
  INSTRUCTOR: 'instructor',
  WORKSHOP_SUPERVISOR: 'workshop_supervisor',
  TECHNICIAN: 'technician',

  // ============================================
  // SUPPORT STAFF (Level 50-70)
  // ============================================
  LIBRARIAN: 'librarian',
  LAB_TECHNICIAN: 'lab_technician',
  NURSE: 'nurse',
  COUNSELOR: 'counselor',
  MATRON: 'matron',
  PATRON: 'patron',
  WARDEN: 'warden',
  SECURITY: 'security',
  DRIVER: 'driver',
  STORE_KEEPER: 'store_keeper',
  TRANSPORT_OFFICER: 'transport_officer',
  MAINTENANCE_OFFICER: 'maintenance_officer',
  COOK: 'cook',
  CLEANER: 'cleaner',

  // ============================================
  // END USERS (Level 80-100)
  // ============================================
  PARENT: 'parent',
  STUDENT: 'student',
} as const;

/**
 * Type representing any valid application role
 */
export type AppRole = (typeof APP_ROLES)[keyof typeof APP_ROLES];

/**
 * Roles permitted to perform offline/native-app SYNC WRITES (attendance,
 * grades, students, classes, clinic visits, security rounds). This is the
 * academic-staff + leadership + admin set, plus the two FIELD support roles
 * whose primary daily workflow is offline-first: NURSE (clinic_visits) and
 * SECURITY (security_rounds). It deliberately EXCLUDES end users (STUDENT,
 * PARENT) and the remaining non-academic support roles, none of which
 * legitimately mark attendance, enter grades, or mutate the synced tables.
 * The online controllers already grant these two roles (clinic-visits.controller
 * CLINIC_ROLES includes NURSE; security-ops.controller @Post('rounds') includes
 * SECURITY) — without them here the offline replay 403s and the record is lost.
 * Used to gate the /sync write endpoints, which were previously @SkipRoles()
 * (any authenticated user could forge grades).
 */
export const SYNC_WRITE_ROLES: AppRole[] = [
  APP_ROLES.PLATFORM_ADMIN,
  APP_ROLES.OWNER,
  APP_ROLES.SCHOOL_OWNER,
  APP_ROLES.ORG_ADMIN,
  APP_ROLES.PRINCIPAL,
  APP_ROLES.DEPUTY_PRINCIPAL,
  APP_ROLES.DEPUTY_ACADEMICS,
  APP_ROLES.DIRECTOR_OF_STUDIES,
  APP_ROLES.SENIOR_MASTER,
  APP_ROLES.VICE_CHANCELLOR,
  APP_ROLES.DEPUTY_VICE_CHANCELLOR,
  APP_ROLES.REGISTRAR,
  APP_ROLES.DEAN,
  APP_ROLES.ASSOCIATE_DEAN,
  APP_ROLES.TVET_PRINCIPAL,
  APP_ROLES.TVET_DEPUTY,
  APP_ROLES.TVET_REGISTRAR,
  APP_ROLES.HOD,
  APP_ROLES.HOD_TVET,
  APP_ROLES.DEPARTMENT_CHAIR,
  APP_ROLES.PROGRAM_COORDINATOR,
  APP_ROLES.ADMIN,
  APP_ROLES.SCHOOL_ADMIN,
  APP_ROLES.EXAM_OFFICER,
  APP_ROLES.CLASS_TEACHER,
  APP_ROLES.TEACHER,
  APP_ROLES.PROFESSOR,
  APP_ROLES.ASSOCIATE_PROFESSOR,
  APP_ROLES.SENIOR_LECTURER,
  APP_ROLES.LECTURER,
  APP_ROLES.ASSISTANT_LECTURER,
  APP_ROLES.TUTORIAL_ASSISTANT,
  APP_ROLES.CHIEF_INSTRUCTOR,
  APP_ROLES.INSTRUCTOR,
  APP_ROLES.WORKSHOP_SUPERVISOR,
  // FIELD support roles — offline-first daily workflows (R5-01). Matches the
  // online controllers (clinic-visits CLINIC_ROLES, security-ops rounds).
  APP_ROLES.NURSE, // logs clinic_visits offline (clinic_visit_save_service.dart)
  APP_ROLES.SECURITY, // logs security_rounds offline (round_save_service.dart)
];

/**
 * Role hierarchy levels (lower = more authority)
 */
export const ROLE_HIERARCHY: Record<string, number> = {
  // Platform (0-9)
  [APP_ROLES.VENDOR]: 1,
  [APP_ROLES.PLATFORM_ADMIN]: 5,

  // Governance (10-14)
  [APP_ROLES.OWNER]: 10,
  [APP_ROLES.SCHOOL_OWNER]: 10,
  [APP_ROLES.ORG_ADMIN]: 12,

  // University Leadership (12-20)
  [APP_ROLES.VICE_CHANCELLOR]: 12,
  [APP_ROLES.DEPUTY_VICE_CHANCELLOR]: 14,
  [APP_ROLES.REGISTRAR]: 16,
  [APP_ROLES.UNIVERSITY_BURSAR]: 16,

  // Secondary Leadership (15-25)
  [APP_ROLES.PRINCIPAL]: 15,
  [APP_ROLES.DEPUTY_PRINCIPAL]: 18,
  [APP_ROLES.DEPUTY_ACADEMICS]: 18,
  [APP_ROLES.DIRECTOR_OF_STUDIES]: 20,
  [APP_ROLES.SENIOR_MASTER]: 22,

  // TVET Leadership (15-20)
  [APP_ROLES.TVET_PRINCIPAL]: 15,
  [APP_ROLES.TVET_DEPUTY]: 18,
  [APP_ROLES.TVET_REGISTRAR]: 20,

  // Faculty/Department (20-35)
  [APP_ROLES.DEAN]: 20,
  [APP_ROLES.ASSOCIATE_DEAN]: 22,
  [APP_ROLES.DEPARTMENT_CHAIR]: 28,
  [APP_ROLES.PROGRAM_COORDINATOR]: 30,
  [APP_ROLES.HOD]: 30,
  [APP_ROLES.HOD_TVET]: 30,
  [APP_ROLES.GAMES_MASTER]: 32,
  [APP_ROLES.DISCIPLINE_MASTER]: 32,
  [APP_ROLES.INDUSTRIAL_LIAISON]: 33,
  [APP_ROLES.ATTACHMENT_COORDINATOR]: 34,

  // Administrative (35-40)
  [APP_ROLES.ADMIN]: 35,
  [APP_ROLES.SCHOOL_ADMIN]: 35,
  [APP_ROLES.BURSAR]: 35,
  [APP_ROLES.FINANCE]: 35,
  [APP_ROLES.EXAM_OFFICER]: 35,

  // University Academic (35-48)
  [APP_ROLES.PROFESSOR]: 35,
  [APP_ROLES.ASSOCIATE_PROFESSOR]: 38,
  [APP_ROLES.SENIOR_LECTURER]: 40,
  [APP_ROLES.LECTURER]: 42,
  [APP_ROLES.ASSISTANT_LECTURER]: 44,
  [APP_ROLES.TUTORIAL_ASSISTANT]: 46,
  [APP_ROLES.ACADEMIC_ADVISOR]: 48,
  [APP_ROLES.RESEARCH_ASSISTANT]: 48,

  // Teaching (40-48)
  [APP_ROLES.CLASS_TEACHER]: 40,
  [APP_ROLES.TEACHER]: 42,
  [APP_ROLES.CHIEF_INSTRUCTOR]: 40,
  [APP_ROLES.INSTRUCTOR]: 42,
  [APP_ROLES.WORKSHOP_SUPERVISOR]: 44,
  [APP_ROLES.TECHNICIAN]: 46,

  // Support (50-70)
  [APP_ROLES.LIBRARIAN]: 50,
  [APP_ROLES.LAB_TECHNICIAN]: 50,
  [APP_ROLES.NURSE]: 50,
  [APP_ROLES.COUNSELOR]: 50,
  [APP_ROLES.MATRON]: 52,
  [APP_ROLES.PATRON]: 52,
  [APP_ROLES.WARDEN]: 52,
  [APP_ROLES.STORE_KEEPER]: 55,
  [APP_ROLES.TRANSPORT_OFFICER]: 55,
  [APP_ROLES.MAINTENANCE_OFFICER]: 55,
  [APP_ROLES.SECURITY]: 60,
  [APP_ROLES.DRIVER]: 60,
  [APP_ROLES.COOK]: 65,
  [APP_ROLES.CLEANER]: 70,

  // Users (80-100)
  [APP_ROLES.PARENT]: 80,
  [APP_ROLES.STUDENT]: 100,
};

/**
 * Role aliases - maps legacy/alternate names to canonical roles
 */
export const ROLE_ALIASES: Record<string, AppRole> = {
  school_admin: APP_ROLES.ADMIN,
  school_owner: APP_ROLES.OWNER,
  // Institution-specific CFO title; permissions are the canonical bursar set.
  university_bursar: APP_ROLES.BURSAR,
  finance_officer: APP_ROLES.FINANCE,
  accountant: APP_ROLES.FINANCE,
  head_of_department: APP_ROLES.HOD,
  super_admin: APP_ROLES.PLATFORM_ADMIN,
  headmaster: APP_ROLES.PRINCIPAL,
  headmistress: APP_ROLES.PRINCIPAL,
  head_teacher: APP_ROLES.PRINCIPAL,
};

/**
 * Role IMPLICATIONS — an explicit "is-a" relation between two DISTINCT
 * canonical roles. NOT an alias (both roles keep their own identity, so a
 * route may still require the specific role) and NOT the numeric
 * ROLE_HIERARCHY (a level is a ranking, never a capability grant).
 *
 * `class_teacher` (form teacher) IS a teacher who additionally owns a class.
 * The portal capability map grants it the FULL teacher route/action set plus
 * class management (useCapabilities/roles-extended.ts), and it is an
 * independently assignable canonical role that ROLE_ALIASES deliberately does
 * NOT fold into `teacher` — several routes admit CLASS_TEACHER specifically
 * (assessments-read, offline-preload, misc-guardian-verify). Without this
 * relation a standalone class_teacher is 403'd by every one of the ~450
 * `@Roles(UserRole.TEACHER, ...)` sites, so advertised workflows such as
 * `message_parents` (GET /teacher/parents + POST /communication/messages)
 * are unusable.
 *
 * Keep this map tiny, explicit and acyclic. Every entry widens real access,
 * so add one only when the implied role is a strict capability subset of the
 * implying role.
 */
export const ROLE_IMPLICATIONS: Readonly<
  Partial<Record<AppRole, readonly AppRole[]>>
> = {
  [APP_ROLES.CLASS_TEACHER]: [APP_ROLES.TEACHER],
};

/**
 * Expand a set of ASSIGNED canonical roles with everything those roles imply.
 *
 * Used for ROUTE authorization only. The assigned set is kept separately so
 * per-role policy tables (e.g. `communication_role_permissions`) still
 * evaluate the roles a tenant actually granted — an implied role must never
 * become a loophole around an explicit per-role deny.
 *
 * Order-stable (assigned roles first) and de-duplicated. Resolves chains via
 * a worklist so a future multi-level entry cannot silently half-apply.
 */
export function expandRoleImplications(
  roles: readonly AppRole[],
): AppRole[] {
  const expanded: AppRole[] = [];
  const seen = new Set<AppRole>();
  const queue: AppRole[] = [...roles];

  while (queue.length > 0) {
    const role = queue.shift() as AppRole;
    if (seen.has(role)) continue;
    seen.add(role);
    expanded.push(role);
    for (const implied of ROLE_IMPLICATIONS[role] ?? []) {
      if (!seen.has(implied)) queue.push(implied);
    }
  }

  return expanded;
}

/**
 * Normalize a role string to its canonical form
 * Handles legacy aliases and case differences
 */
export function normalizeRole(role: string): AppRole | null {
  if (!role) return null;

  const lowerRole = role.toLowerCase().trim();

  // Check aliases first (priority over direct match)
  if (lowerRole in ROLE_ALIASES) {
    return ROLE_ALIASES[lowerRole];
  }

  // Check if it's already a valid role
  const allRoles = Object.values(APP_ROLES) as string[];
  if (allRoles.includes(lowerRole)) {
    return lowerRole as AppRole;
  }

  return null;
}

/**
 * Check if a string is a valid role
 */
export function isValidRole(role: string): role is AppRole {
  return normalizeRole(role) !== null;
}

/**
 * Get all valid role values as an array
 */
export function getAllRoles(): AppRole[] {
  return Object.values(APP_ROLES);
}

const NON_STAFF_ROLES: ReadonlySet<AppRole> = new Set([
  APP_ROLES.VENDOR,
  APP_ROLES.PLATFORM_ADMIN,
  APP_ROLES.OWNER,
  APP_ROLES.SCHOOL_OWNER,
  APP_ROLES.ORG_ADMIN,
  APP_ROLES.PARENT,
  APP_ROLES.STUDENT,
]);

/** Roles whose canonical domain record is `staff`. */
export function getStaffRoles(): AppRole[] {
  return getAllRoles().filter((role) => !NON_STAFF_ROLES.has(role));
}

export function isStaffRole(role: string): boolean {
  const normalized = normalizeRole(role);
  return normalized !== null && !NON_STAFF_ROLES.has(normalized);
}

/**
 * Get role hierarchy level (lower = more authority)
 * Returns Infinity for invalid roles
 */
export function getRoleLevel(role: string): number {
  const normalized = normalizeRole(role);
  if (!normalized) return Infinity;
  return ROLE_HIERARCHY[normalized] ?? Infinity;
}

/**
 * Check if roleA has equal or higher authority than roleB
 */
export function hasAuthorityOver(roleA: string, roleB: string): boolean {
  return getRoleLevel(roleA) <= getRoleLevel(roleB);
}

/**
 * SQL-safe list of all roles for database constraints
 */
export function getRolesForSQLConstraint(): string {
  return getAllRoles()
    .map((r) => `'${r}'`)
    .join(', ');
}
