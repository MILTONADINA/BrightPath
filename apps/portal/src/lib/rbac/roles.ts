/**
 * Role Definitions and Hierarchy for BrightPath
 * 
 * Based on East African (Kenya, Uganda, Tanzania) school structure
 * 
 * Roles are hierarchical with levels 0-100:
 * - Lower number = higher authority
 * - Higher authority can manage lower authority roles
 * 
 * ROLE ASSIGNMENT RULES:
 * - Principal/Admin assigns: Deputy, DOS, Senior Master, HODs, Bursar
 * - DOS assigns: Class Teachers to classes, Subject allocation
 * - HOD assigns: Subject teachers within department
 * - All staff roles assigned by Principal/Deputy/Admin only
 */

import type { Permission } from './permissions';
import { APP_ROLES } from '@brightpath/shared/roles';
import { SCHOOL_LEADERSHIP_ROLE_DEFINITIONS } from './role-definitions-school-leadership';
import { SCHOOL_OPERATIONS_ROLE_DEFINITIONS } from './role-definitions-school-operations';
import { SUPPORT_UNIVERSITY_ROLE_DEFINITIONS } from './role-definitions-support-university';
import { UNIVERSITY_TVET_ROLE_DEFINITIONS } from './role-definitions-university-tvet';
import { TVET_SUPPORT_ROLE_DEFINITIONS } from './role-definitions-tvet-support';

const PORTAL_ROLE_PRESENTATION_KEYS = {
    // Platform/System Roles (Level 0-5)
    VENDOR: 'vendor', // Platform vendor (metrics access, no school data)
    PLATFORM_ADMIN: 'platform_admin',

    // School Governance (Level 10-14) - Board members, owners
    OWNER: 'owner', // Tenant owner
    SCHOOL_OWNER: 'school_owner', // School/institution owner (alias for OWNER)
    ORG_ADMIN: 'org_admin', // Organization-level admin (school groups)

    // ============================================
    // SECONDARY SCHOOL ROLES
    // ============================================
    
    // School Leadership (Level 15-25)
    PRINCIPAL: 'principal', // Head Teacher / Headmaster
    DEPUTY_PRINCIPAL: 'deputy_principal', // Deputy Head - Administration
    DEPUTY_ACADEMICS: 'deputy_academics', // Deputy Head - Academics (some schools have two deputies)
    DIRECTOR_OF_STUDIES: 'director_of_studies', // DOS - Academic planning, timetable, exams
    SENIOR_MASTER: 'senior_master', // Discipline, student welfare, co-curricular

    // Department Heads (Level 30-35)
    HOD: 'hod', // Head of Department
    GAMES_MASTER: 'games_master', // Sports & Physical Education coordinator
    DISCIPLINE_MASTER: 'discipline_master', // Student discipline (reports to Senior Master)

    // Administrative Staff (Level 35-40)
    ADMIN: 'admin', // School administrator / Secretary
    SCHOOL_ADMIN: 'school_admin', // Alias for admin
    BURSAR: 'bursar', // Finance Officer / Accountant
    FINANCE: 'finance', // Finance role (alias for bursar)
    EXAM_OFFICER: 'exam_officer', // Examination coordination

    // Teaching Staff (Level 40-45)
    CLASS_TEACHER: 'class_teacher', // Form teacher / Class patron
    TEACHER: 'teacher', // Subject teacher

    // ============================================
    // UNIVERSITY / TERTIARY ROLES
    // ============================================
    
    // University Leadership (Level 12-18)
    VICE_CHANCELLOR: 'vice_chancellor', // VC - Chief executive
    DEPUTY_VICE_CHANCELLOR: 'deputy_vice_chancellor', // DVC (Academic/Admin/Finance)
    REGISTRAR: 'registrar', // Chief administrator, student records
    UNIVERSITY_BURSAR: 'university_bursar', // Chief financial officer

    // Faculty Leadership (Level 20-25)
    DEAN: 'dean', // Dean of Faculty/College/School
    ASSOCIATE_DEAN: 'associate_dean', // Deputy to Dean
    
    // Department Level (Level 28-32)
    DEPARTMENT_CHAIR: 'department_chair', // Head of Academic Department
    PROGRAM_COORDINATOR: 'program_coordinator', // Program/Course coordinator
    
    // Academic Staff (Level 35-45)
    PROFESSOR: 'professor', // Full Professor
    ASSOCIATE_PROFESSOR: 'associate_professor', // Associate Professor
    SENIOR_LECTURER: 'senior_lecturer', // Senior Lecturer
    LECTURER: 'lecturer', // Lecturer
    ASSISTANT_LECTURER: 'assistant_lecturer', // Assistant Lecturer  
    TUTORIAL_ASSISTANT: 'tutorial_assistant', // Graduate Fellow / TA
    
    // University Support (Level 50)
    ACADEMIC_ADVISOR: 'academic_advisor', // Student academic counseling
    RESEARCH_ASSISTANT: 'research_assistant', // Research support

    // ============================================
    // TVET / VOCATIONAL TRAINING ROLES
    // ============================================
    
    // TVET Leadership (Level 15-20)
    TVET_PRINCIPAL: 'tvet_principal', // Principal of TVET institution
    TVET_DEPUTY: 'tvet_deputy', // Deputy Principal
    TVET_REGISTRAR: 'tvet_registrar', // Academic registrar
    
    // TVET Department Level (Level 28-35)
    HOD_TVET: 'hod_tvet', // Head of Trade/Department
    INDUSTRIAL_LIAISON: 'industrial_liaison', // Industry relations officer
    ATTACHMENT_COORDINATOR: 'attachment_coordinator', // Industrial attachment coordination
    
    // TVET Instructional Staff (Level 40-48)
    CHIEF_INSTRUCTOR: 'chief_instructor', // Senior instructor
    INSTRUCTOR: 'instructor', // Vocational instructor/trainer
    WORKSHOP_SUPERVISOR: 'workshop_supervisor', // Workshop/practical supervision
    TECHNICIAN: 'technician', // Technical support

    // ============================================
    // SUPPORT STAFF (ALL INSTITUTIONS)
    // ============================================
    
    // Support Staff - Academic (Level 50)
    LIBRARIAN: 'librarian',
    LAB_TECHNICIAN: 'lab_technician',

    // Support Staff - Welfare (Level 50-55)
    NURSE: 'nurse', // School nurse / Medical officer
    COUNSELOR: 'counselor', // Guidance and counseling
    MATRON: 'matron', // Girls boarding welfare
    PATRON: 'patron', // Boys boarding welfare  
    WARDEN: 'warden', // Hostel warden / Boarding master

    // Support Staff - Operations (Level 60-70)
    SECURITY: 'security', // Security personnel
    DRIVER: 'driver', // School bus driver
    STORE_KEEPER: 'store_keeper', // Stores management
    COOK: 'cook', // Kitchen staff
    CLEANER: 'cleaner', // Sanitation staff

    // Users (Level 80-100)
    PARENT: 'parent',
    STUDENT: 'student',
} as const;
void PORTAL_ROLE_PRESENTATION_KEYS;

// Authorization role identity comes from the shared backend contract. The
// presentation-only key list above is intentionally not consulted by guards.
export const ROLES = APP_ROLES;

export type Role = typeof ROLES[keyof typeof ROLES];

/**
 * Role metadata
 */
export interface RoleDefinition {
    name: Role;
    displayName: string;
    description: string;
    level: number;
    type: 'system' | 'school' | 'guardian' | 'learner' | 'support';
    permissions: Permission[];
    color?: string;
    isDefault?: boolean;
    /** Who can assign this role */
    assignableBy?: Role[];
}

/**
 * Complete role definitions with permissions
 */
export const ROLE_DEFINITIONS = {
    ...SCHOOL_LEADERSHIP_ROLE_DEFINITIONS,
    ...SCHOOL_OPERATIONS_ROLE_DEFINITIONS,
    ...SUPPORT_UNIVERSITY_ROLE_DEFINITIONS,
    ...UNIVERSITY_TVET_ROLE_DEFINITIONS,
    ...TVET_SUPPORT_ROLE_DEFINITIONS,
} as Record<Role, RoleDefinition>;

/**
 * Get role definition by name
 */
export function getRoleDefinition(role: Role): RoleDefinition | undefined {
    return ROLE_DEFINITIONS[role];
}

/**
 * Get all permissions for a role
 */
export function getRolePermissions(role: Role): Permission[] {
    return ROLE_DEFINITIONS[role]?.permissions || [];
}


/**
 * Check if a user with managerRole can ASSIGN targetRole
 * Uses only the explicit capability list. Rank is never authorization.
 */
export function canAssignRole(managerRole: Role, targetRole: Role): boolean {
    const target = ROLE_DEFINITIONS[targetRole];
    
    if (!target) return false;
    
    return target.assignableBy?.includes(managerRole) ?? false;
}

/**
 * Get all roles that can be assigned by a given role
 */
export function getAssignableRoles(role: Role): Role[] {
    return Object.values(ROLES).filter(targetRole =>
        canAssignRole(role, targetRole)
    );
}

/**
 * Get permissions for multiple roles (union)
 */
export function getCombinedPermissions(roles: Role[]): Permission[] {
    const permissionSet = new Set<Permission>();

    roles.forEach(role => {
        getRolePermissions(role).forEach(permission => {
            permissionSet.add(permission);
        });
    });

    return Array.from(permissionSet);
}
