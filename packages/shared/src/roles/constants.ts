/**
 * RBAC Role Constants - Synced with backend app-roles.ts
 * @see backend/src/auth/app-roles.ts for canonical source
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

export type AppRole = (typeof APP_ROLES)[keyof typeof APP_ROLES];

/**
 * Alternate stored spellings accepted by the backend role contract. Keep this
 * byte-for-byte aligned with backend/src/auth/app-roles.ts; portal and Edge
 * consumers must normalize through this bridge rather than carrying private
 * alias tables.
 */
export const ROLE_ALIASES: Readonly<Record<string, AppRole>> = {
  school_admin: APP_ROLES.ADMIN,
  school_owner: APP_ROLES.OWNER,
  university_bursar: APP_ROLES.BURSAR,
  finance_officer: APP_ROLES.FINANCE,
  accountant: APP_ROLES.FINANCE,
  head_of_department: APP_ROLES.HOD,
  super_admin: APP_ROLES.PLATFORM_ADMIN,
  headmaster: APP_ROLES.PRINCIPAL,
  headmistress: APP_ROLES.PRINCIPAL,
  head_teacher: APP_ROLES.PRINCIPAL,
};

export function normalizeRole(role: string): AppRole | null {
  const normalized = role.trim().toLowerCase();
  if (!normalized) return null;
  const canonical = ROLE_ALIASES[normalized] ?? normalized;
  return isValidRole(canonical) ? canonical : null;
}

/**
 * Validate if a string is a valid app role
 */
export function isValidRole(role: string): role is AppRole {
  return Object.values(APP_ROLES).includes(role as AppRole);
}

/**
 * Assert a role is valid, throwing if not
 * Use in security-critical contexts to fail closed
 */
export function assertValidRole(role: string): asserts role is AppRole {
  if (!isValidRole(role)) {
    throw new Error(
      `Invalid role: ${role}. Must be one of: ${Object.values(APP_ROLES).join(', ')}`
    );
  }
}

/**
 * Get all valid roles
 */
export function getAllRoles(): AppRole[] {
  return Object.values(APP_ROLES);
}

/**
 * Role Hierarchy - Lower number = higher authority
 * Inversed from backend for frontend comparison logic
 */
export const ROLE_HIERARCHY: Record<string, number> = {
  // Platform (highest authority)
  vendor: 1,
  platform_admin: 5,

  // Governance
  owner: 10,
  school_owner: 10,
  org_admin: 12,

  // University Leadership
  vice_chancellor: 12,
  deputy_vice_chancellor: 14,
  registrar: 16,
  university_bursar: 16,

  // Secondary Leadership
  principal: 15,
  deputy_principal: 18,
  deputy_academics: 18,
  director_of_studies: 20,
  senior_master: 22,

  // TVET Leadership
  tvet_principal: 15,
  tvet_deputy: 18,
  tvet_registrar: 20,

  // Faculty/Department
  dean: 20,
  associate_dean: 22,
  department_chair: 28,
  program_coordinator: 30,
  hod: 30,
  hod_tvet: 30,
  games_master: 32,
  discipline_master: 32,
  industrial_liaison: 33,
  attachment_coordinator: 34,

  // Administrative
  admin: 35,
  school_admin: 35,
  bursar: 35,
  finance: 35,
  exam_officer: 35,

  // University Academic
  professor: 35,
  associate_professor: 38,
  senior_lecturer: 40,
  lecturer: 42,
  assistant_lecturer: 44,
  tutorial_assistant: 46,
  academic_advisor: 48,
  research_assistant: 48,

  // Teaching
  class_teacher: 40,
  teacher: 42,
  chief_instructor: 40,
  instructor: 42,
  workshop_supervisor: 44,
  technician: 46,

  // Support
  librarian: 50,
  lab_technician: 50,
  nurse: 50,
  counselor: 50,
  matron: 52,
  patron: 52,
  warden: 52,
  store_keeper: 55,
  transport_officer: 55,
  maintenance_officer: 55,
  security: 60,
  driver: 60,
  cook: 65,
  cleaner: 70,

  // Users (lowest authority)
  parent: 80,
  student: 100,
};

/**
 * Select a role for presentation (for example, the sidebar badge).
 * This is ranking only: callers MUST NOT use the result as an authorization
 * decision; capabilities and backend guards remain authoritative for access.
 */
export function selectHighestAuthorityRole(roles: readonly string[]): string {
  let selectedRole = '';
  let selectedLevel = Number.POSITIVE_INFINITY;
  for (const role of roles) {
    const level = ROLE_HIERARCHY[role];
    if (typeof level === 'number' && level < selectedLevel) {
      selectedRole = role;
      selectedLevel = level;
    }
  }
  return selectedRole;
}

/**
 * Permissions by role
 */
export const PERMISSIONS: Record<string, string[]> = {
  platform_admin: [
    'manage_tenants',
    'manage_subscriptions',
    'manage_platform_settings',
    'view_all_data',
    'manage_feature_flags',
    'impersonate_users',
    'view_audit_logs',
  ],
  vendor: ['view_subscription_metrics', 'view_financial_reports', 'export_financial_data'],
  owner: [
    'manage_network',
    'view_organization_analytics',
    'manage_schools',
    'assign_principals',
    'manage_org_billing',
    'manage_system_settings',
  ],
  admin: [
    'request_principal_transfer',
    'manage_schools',
    'view_schools',
    'manage_academic_years',
    'manage_programs',
    'manage_class_sections',
    'manage_courses',
    'manage_terms',
    'view_academic_setup',
    'manage_students',
    'view_students',
    'manage_staff',
    'manage_departments',
    'manage_teacher_assignments',
    'view_staff',
    'mark_attendance',
    'view_attendance',
    'manage_timetable',
    'view_timetable',
    'create_assessments',
    'manage_assessments',
    'enter_grades',
    'view_grades',
    'send_communications',
    'manage_templates',
    'view_communications',
    'view_analytics',
    'manage_system_settings',
    'manage_notification_settings',
    'view_settings',
  ],
  principal: [
    'view_schools',
    'manage_academic_years',
    'manage_programs',
    'view_students',
    'manage_students',
    'release_grades',
    'view_analytics',
    'send_communications',
  ],
  exam_officer: [
    'manage_assessments',
    'verify_grades_exam',
    'view_grades',
    'view_students',
    'view_academic_setup',
    'view_analytics',
  ],
  hod: [
    'verify_grades_hod',
    'manage_department_data',
    'view_staff',
    'view_grades',
    'view_academic_setup',
    'department_communications',
  ],
  finance: ['manage_fee_profiles', 'create_invoices', 'record_payments', 'view_financial_data', 'view_students'],
  bursar: ['manage_fee_profiles', 'create_invoices', 'record_payments', 'view_financial_data', 'view_students'],
  teacher: [
    'mark_attendance',
    'enter_grades',
    'create_assessments',
    'manage_courses',
    'view_students',
    'view_timetable',
    'send_communications',
    'view_limited_analytics',
  ],
  librarian: ['manage_library', 'view_students', 'view_reports'],
  parent: [
    'view_own_student_data',
    'view_own_grades',
    'view_own_attendance',
    'view_own_fees',
    'view_communications',
    'limited_communication',
  ],
  student: [
    'view_own_student_data',
    'view_own_grades',
    'view_own_attendance',
    'view_own_fees',
    'view_timetable',
    'view_communications',
  ],
};
