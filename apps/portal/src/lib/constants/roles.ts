/**
 * User Role Constants for UI Display
 * Synced with lib/rbac/roles.ts
 * 
 * Canonical role catalogue across Secondary, University, TVET, and Support.
 */

import { isValidRole, ROLE_HIERARCHY } from "@/lib/rbac-constants";

export const USER_ROLES = [
  // Platform
  { value: "platform_admin", label: "Platform Administrator", description: "Full platform access across all tenants" },
  
  // School Governance
  { value: "owner", label: "School Owner", description: "School owner with full tenant access" },
  
  // ============================================
  // SECONDARY SCHOOL ROLES
  // ============================================
  
  // School Leadership
  { value: "principal", label: "Principal / Head Teacher", description: "Chief administrator of the school" },
  { value: "deputy_principal", label: "Deputy Principal (Administration)", description: "Deputy head for administration and discipline" },
  { value: "deputy_academics", label: "Deputy Principal (Academics)", description: "Deputy head for academic affairs" },
  { value: "director_of_studies", label: "Director of Studies (DOS)", description: "Academic planning, timetabling, exams" },
  { value: "senior_master", label: "Senior Master/Mistress", description: "Student discipline and co-curricular activities" },
  
  // Department Heads
  { value: "hod", label: "Head of Department", description: "Department head with subject oversight" },
  { value: "games_master", label: "Games Master/Mistress", description: "Sports and physical education coordinator" },
  { value: "discipline_master", label: "Discipline Master/Mistress", description: "Student discipline and behavior management" },
  
  // Administrative Staff
  { value: "admin", label: "Administrator / Secretary", description: "School administrative officer" },
  { value: "bursar", label: "Bursar / Finance Officer", description: "Financial management and fee collection" },
  { value: "exam_officer", label: "Examination Officer", description: "Examination coordination and management" },
  
  // Teaching Staff
  { value: "class_teacher", label: "Class Teacher / Form Teacher", description: "Class patron with student welfare" },
  { value: "teacher", label: "Subject Teacher", description: "Teaching staff" },

  // ============================================
  // UNIVERSITY / TERTIARY ROLES
  // ============================================
  
  // University Leadership
  { value: "vice_chancellor", label: "Vice Chancellor", description: "Chief executive of the university" },
  { value: "deputy_vice_chancellor", label: "Deputy Vice Chancellor", description: "DVC (Academic/Admin/Finance)" },
  { value: "registrar", label: "Registrar", description: "Chief administrator, student records" },
  { value: "university_bursar", label: "University Bursar", description: "Chief financial officer" },
  
  // Faculty Leadership
  { value: "dean", label: "Dean", description: "Dean of Faculty/College/School" },
  { value: "associate_dean", label: "Associate Dean", description: "Deputy to Dean" },
  
  // Department Level
  { value: "department_chair", label: "Department Chair", description: "Head of Academic Department" },
  { value: "program_coordinator", label: "Program Coordinator", description: "Program/Course coordinator" },
  
  // Academic Staff
  { value: "professor", label: "Professor", description: "Full Professor" },
  { value: "associate_professor", label: "Associate Professor", description: "Associate Professor" },
  { value: "senior_lecturer", label: "Senior Lecturer", description: "Senior Lecturer" },
  { value: "lecturer", label: "Lecturer", description: "Lecturer" },
  { value: "assistant_lecturer", label: "Assistant Lecturer", description: "Assistant Lecturer" },
  { value: "tutorial_assistant", label: "Tutorial Assistant", description: "Graduate Fellow / Teaching Assistant" },
  
  // University Support
  { value: "academic_advisor", label: "Academic Advisor", description: "Student academic counseling" },
  { value: "research_assistant", label: "Research Assistant", description: "Research support" },

  // ============================================
  // TVET / VOCATIONAL TRAINING ROLES
  // ============================================
  
  // TVET Leadership
  { value: "tvet_principal", label: "TVET Principal", description: "Principal of TVET institution" },
  { value: "tvet_deputy", label: "TVET Deputy Principal", description: "Deputy Principal of TVET" },
  { value: "tvet_registrar", label: "TVET Registrar", description: "Academic registrar for TVET" },
  
  // TVET Department Level
  { value: "hod_tvet", label: "Head of Trade/Department", description: "Head of vocational trade department" },
  { value: "industrial_liaison", label: "Industrial Liaison Officer", description: "Industry relations and partnerships" },
  { value: "attachment_coordinator", label: "Attachment Coordinator", description: "Industrial attachment coordination" },
  
  // TVET Instructional Staff
  { value: "chief_instructor", label: "Chief Instructor", description: "Senior vocational instructor" },
  { value: "instructor", label: "Instructor", description: "Vocational instructor/trainer" },
  { value: "workshop_supervisor", label: "Workshop Supervisor", description: "Workshop/practical supervision" },
  { value: "technician", label: "Technician", description: "Technical support for workshops/labs" },

  // ============================================
  // SUPPORT STAFF (ALL INSTITUTIONS)
  // ============================================
  
  // Support Staff - Academic
  { value: "librarian", label: "Librarian", description: "Library management" },
  { value: "lab_technician", label: "Laboratory Technician", description: "Science laboratory management" },
  
  // Support Staff - Welfare
  { value: "nurse", label: "School Nurse", description: "Medical and health services" },
  { value: "counselor", label: "Guidance & Counseling", description: "Student counseling services" },
  { value: "matron", label: "Matron", description: "Girls boarding welfare and supervision" },
  { value: "patron", label: "Patron", description: "Boys boarding welfare and supervision" },
  { value: "warden", label: "Hostel Warden", description: "Boarding house supervision" },
  
  // Support Staff - Operations
  { value: "security", label: "Security Personnel", description: "School security and gate management" },
  { value: "driver", label: "School Driver", description: "School bus/vehicle driver" },
  { value: "store_keeper", label: "Store Keeper", description: "Stores and inventory management" },
  { value: "transport_officer", label: "Transport Officer", description: "School transport operations and safety" },
  { value: "maintenance_officer", label: "Maintenance Officer", description: "Facilities and maintenance operations" },
  { value: "cook", label: "Kitchen Staff", description: "School kitchen and meal preparation" },
  { value: "cleaner", label: "Sanitation Staff", description: "School cleaning and sanitation" },
  
  // Users
  { value: "parent", label: "Parent / Guardian", description: "Parent or guardian of student(s)" },
  { value: "student", label: "Student", description: "Student account" },
] as const;

export type UserRole = (typeof USER_ROLES)[number]["value"];

// Alias for backward compatibility
export type RoleValue = UserRole;

// Role categories for UI grouping
export const ROLE_CATEGORIES = {
  PLATFORM: ["platform_admin"],
  GOVERNANCE: ["owner"],
  
  // Secondary School
  SECONDARY_LEADERSHIP: ["principal", "deputy_principal", "deputy_academics", "director_of_studies", "senior_master"],
  SECONDARY_DEPARTMENT: ["hod", "games_master", "discipline_master"],
  SECONDARY_ADMIN: ["admin", "bursar", "exam_officer"],
  SECONDARY_TEACHING: ["class_teacher", "teacher"],
  
  // University
  UNIVERSITY_LEADERSHIP: ["vice_chancellor", "deputy_vice_chancellor", "registrar", "university_bursar"],
  UNIVERSITY_FACULTY: ["dean", "associate_dean", "department_chair", "program_coordinator"],
  UNIVERSITY_ACADEMIC: ["professor", "associate_professor", "senior_lecturer", "lecturer", "assistant_lecturer", "tutorial_assistant"],
  UNIVERSITY_SUPPORT: ["academic_advisor", "research_assistant"],
  
  // TVET
  TVET_LEADERSHIP: ["tvet_principal", "tvet_deputy", "tvet_registrar"],
  TVET_DEPARTMENT: ["hod_tvet", "industrial_liaison", "attachment_coordinator"],
  TVET_INSTRUCTIONAL: ["chief_instructor", "instructor", "workshop_supervisor", "technician"],
  
  // Support (All institutions)
  SUPPORT_ACADEMIC: ["librarian", "lab_technician"],
  SUPPORT_WELFARE: ["nurse", "counselor", "matron", "patron", "warden"],
  SUPPORT_OPERATIONS: ["security", "driver", "store_keeper", "transport_officer", "maintenance_officer", "cook", "cleaner"],
  
  USERS: ["parent", "student"],
} as const;

const NON_STAFF_ROLE_VALUES: ReadonlySet<string> = new Set([
  "vendor",
  "owner",
  "school_owner",
  "org_admin",
  ...ROLE_CATEGORIES.PLATFORM,
  ...ROLE_CATEGORIES.GOVERNANCE,
  ...ROLE_CATEGORIES.USERS,
]);

/** UI projection only; the backend validates and authorizes the role. */
export function isStaffRole(role: string): boolean {
  return isValidRole(role) && !NON_STAFF_ROLE_VALUES.has(role);
}

export const STAFF_ROLE_OPTIONS = USER_ROLES.filter((role) =>
  isStaffRole(role.value),
);

export type StaffRoleOption = (typeof STAFF_ROLE_OPTIONS)[number];

/**
 * UI projection of the backend role ceiling. The API remains authoritative;
 * this keeps forms from offering roles that the current inviter cannot grant.
 */
export function getGrantableStaffRoleOptions(
  inviterRoles: readonly string[],
): readonly StaffRoleOption[] {
  const inviterLevel = inviterRoles.reduce((minimum, role) => {
    const level = ROLE_HIERARCHY[role];
    return typeof level === "number" ? Math.min(minimum, level) : minimum;
  }, Number.POSITIVE_INFINITY);

  if (!Number.isFinite(inviterLevel)) return [];

  return STAFF_ROLE_OPTIONS.filter(({ value }) => {
    const targetLevel = ROLE_HIERARCHY[value];
    return typeof targetLevel === "number" && targetLevel >= inviterLevel;
  });
}

// Institution type to applicable roles mapping
export const INSTITUTION_ROLES = {
  SECONDARY: [
    ...ROLE_CATEGORIES.PLATFORM,
    ...ROLE_CATEGORIES.GOVERNANCE,
    ...ROLE_CATEGORIES.SECONDARY_LEADERSHIP,
    ...ROLE_CATEGORIES.SECONDARY_DEPARTMENT,
    ...ROLE_CATEGORIES.SECONDARY_ADMIN,
    ...ROLE_CATEGORIES.SECONDARY_TEACHING,
    ...ROLE_CATEGORIES.SUPPORT_ACADEMIC,
    ...ROLE_CATEGORIES.SUPPORT_WELFARE,
    ...ROLE_CATEGORIES.SUPPORT_OPERATIONS,
    ...ROLE_CATEGORIES.USERS,
  ],
  UNIVERSITY: [
    ...ROLE_CATEGORIES.PLATFORM,
    ...ROLE_CATEGORIES.GOVERNANCE,
    ...ROLE_CATEGORIES.UNIVERSITY_LEADERSHIP,
    ...ROLE_CATEGORIES.UNIVERSITY_FACULTY,
    ...ROLE_CATEGORIES.UNIVERSITY_ACADEMIC,
    ...ROLE_CATEGORIES.UNIVERSITY_SUPPORT,
    ...ROLE_CATEGORIES.SUPPORT_ACADEMIC,
    ...ROLE_CATEGORIES.SUPPORT_WELFARE,
    ...ROLE_CATEGORIES.SUPPORT_OPERATIONS,
    ...ROLE_CATEGORIES.USERS,
  ],
  TVET: [
    ...ROLE_CATEGORIES.PLATFORM,
    ...ROLE_CATEGORIES.GOVERNANCE,
    ...ROLE_CATEGORIES.TVET_LEADERSHIP,
    ...ROLE_CATEGORIES.TVET_DEPARTMENT,
    ...ROLE_CATEGORIES.TVET_INSTRUCTIONAL,
    ...ROLE_CATEGORIES.SUPPORT_ACADEMIC,
    ...ROLE_CATEGORIES.SUPPORT_WELFARE,
    ...ROLE_CATEGORIES.SUPPORT_OPERATIONS,
    ...ROLE_CATEGORIES.USERS,
  ],
} as const;
