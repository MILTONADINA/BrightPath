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

import { PERMISSIONS, type Permission } from './permissions';

export const ROLES = {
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
export const ROLE_DEFINITIONS: Record<Role, RoleDefinition> = {
    [ROLES.VENDOR]: {
        name: ROLES.VENDOR,
        displayName: 'Platform Vendor',
        description: 'Platform vendor with metrics access, no school data',
        level: 1,
        type: 'system',
        color: 'gray',
        permissions: [PERMISSIONS.AUDIT_VIEW],
    },

    [ROLES.PLATFORM_ADMIN]: {
        name: ROLES.PLATFORM_ADMIN,
        displayName: 'Platform Administrator',
        description: 'Full platform access across all tenants',
        level: 0,
        type: 'system',
        color: 'red',
        permissions: [PERMISSIONS.SYSTEM_MANAGE],
    },

    [ROLES.OWNER]: {
        name: ROLES.OWNER,
        displayName: 'Tenant Owner',
        description: 'Tenant owner with full access',
        level: 10,
        type: 'school',
        color: 'purple',
        assignableBy: [ROLES.PLATFORM_ADMIN],
        permissions: [
            PERMISSIONS.STUDENTS_MANAGE,
            PERMISSIONS.STAFF_MANAGE,
            PERMISSIONS.USERS_MANAGE,
            PERMISSIONS.FEES_MANAGE,
            PERMISSIONS.PAYMENTS_MANAGE,
            PERMISSIONS.GRADES_MANAGE,
            PERMISSIONS.ATTENDANCE_CREATE,
            PERMISSIONS.ATTENDANCE_UPDATE,
            PERMISSIONS.REPORTS_MANAGE,
            PERMISSIONS.SETTINGS_MANAGE,
            PERMISSIONS.ANNOUNCEMENTS_CREATE,
            PERMISSIONS.TIMETABLE_CREATE,
            PERMISSIONS.LIBRARY_VIEW,
            PERMISSIONS.TRANSPORT_VIEW,
            PERMISSIONS.AUDIT_VIEW,
        ],
    },

    [ROLES.SCHOOL_OWNER]: {
        name: ROLES.SCHOOL_OWNER,
        displayName: 'School Owner',
        description: 'School owner with full tenant access',
        level: 10,
        type: 'school',
        color: 'purple',
        assignableBy: [ROLES.PLATFORM_ADMIN],
        permissions: [
            PERMISSIONS.STUDENTS_MANAGE,
            PERMISSIONS.STAFF_MANAGE,
            PERMISSIONS.USERS_MANAGE,
            PERMISSIONS.FEES_MANAGE,
            PERMISSIONS.PAYMENTS_MANAGE,
            PERMISSIONS.GRADES_MANAGE,
            PERMISSIONS.ATTENDANCE_CREATE,
            PERMISSIONS.ATTENDANCE_UPDATE,
            PERMISSIONS.REPORTS_MANAGE,
            PERMISSIONS.SETTINGS_MANAGE,
            PERMISSIONS.ANNOUNCEMENTS_CREATE,
            PERMISSIONS.TIMETABLE_CREATE,
            PERMISSIONS.LIBRARY_VIEW,
            PERMISSIONS.TRANSPORT_VIEW,
            PERMISSIONS.AUDIT_VIEW,
        ],
    },

    [ROLES.ORG_ADMIN]: {
        name: ROLES.ORG_ADMIN,
        displayName: 'Organization Admin',
        description: 'Organization-level admin for school groups',
        level: 12,
        type: 'school',
        color: 'indigo',
        assignableBy: [ROLES.OWNER, ROLES.SCHOOL_OWNER, ROLES.PLATFORM_ADMIN],
        permissions: [
            PERMISSIONS.STUDENTS_MANAGE,
            PERMISSIONS.STAFF_MANAGE,
            PERMISSIONS.USERS_MANAGE,
            PERMISSIONS.FEES_VIEW,
            PERMISSIONS.PAYMENTS_VIEW,
            PERMISSIONS.REPORTS_MANAGE,
            PERMISSIONS.SETTINGS_VIEW,
            PERMISSIONS.ANNOUNCEMENTS_CREATE,
            PERMISSIONS.AUDIT_VIEW,
        ],
    },

    [ROLES.PRINCIPAL]: {
        name: ROLES.PRINCIPAL,
        displayName: 'Principal / Head Teacher',
        description: 'Chief administrator of the school',
        level: 15,
        type: 'school',
        color: 'blue',
        assignableBy: [ROLES.SCHOOL_OWNER, ROLES.PLATFORM_ADMIN],
        permissions: [
            PERMISSIONS.STUDENTS_MANAGE,
            PERMISSIONS.STAFF_MANAGE,
            PERMISSIONS.USERS_MANAGE,
            PERMISSIONS.FEES_VIEW,
            PERMISSIONS.FEES_UPDATE,
            PERMISSIONS.PAYMENTS_VIEW,
            PERMISSIONS.GRADES_VIEW,
            PERMISSIONS.GRADES_UPDATE,
            PERMISSIONS.ATTENDANCE_VIEW,
            PERMISSIONS.ATTENDANCE_UPDATE,
            PERMISSIONS.REPORTS_MANAGE,
            PERMISSIONS.SETTINGS_VIEW,
            PERMISSIONS.ANNOUNCEMENTS_CREATE,
            PERMISSIONS.TIMETABLE_CREATE,
            PERMISSIONS.LIBRARY_VIEW,
            PERMISSIONS.TRANSPORT_VIEW,
            PERMISSIONS.AUDIT_VIEW,
        ],
    },

    [ROLES.DEPUTY_PRINCIPAL]: {
        name: ROLES.DEPUTY_PRINCIPAL,
        displayName: 'Deputy Principal (Administration)',
        description: 'Deputy head for administration, discipline, and general management',
        level: 18,
        type: 'school',
        color: 'blue',
        assignableBy: [ROLES.PRINCIPAL, ROLES.SCHOOL_OWNER],
        permissions: [
            PERMISSIONS.STUDENTS_MANAGE,
            PERMISSIONS.STAFF_VIEW,
            PERMISSIONS.STAFF_UPDATE,
            PERMISSIONS.USERS_VIEW,
            PERMISSIONS.USERS_CREATE,
            PERMISSIONS.FEES_VIEW,
            PERMISSIONS.PAYMENTS_VIEW,
            PERMISSIONS.GRADES_VIEW,
            PERMISSIONS.ATTENDANCE_VIEW,
            PERMISSIONS.ATTENDANCE_UPDATE,
            PERMISSIONS.REPORTS_VIEW,
            PERMISSIONS.REPORTS_CREATE,
            PERMISSIONS.ANNOUNCEMENTS_CREATE,
            PERMISSIONS.TIMETABLE_VIEW,
            PERMISSIONS.TRANSPORT_VIEW,
        ],
    },

    [ROLES.DEPUTY_ACADEMICS]: {
        name: ROLES.DEPUTY_ACADEMICS,
        displayName: 'Deputy Principal (Academics)',
        description: 'Deputy head for academic affairs and curriculum',
        level: 18,
        type: 'school',
        color: 'cyan',
        assignableBy: [ROLES.PRINCIPAL, ROLES.SCHOOL_OWNER],
        permissions: [
            PERMISSIONS.STUDENTS_VIEW,
            PERMISSIONS.STUDENTS_UPDATE,
            PERMISSIONS.GRADES_MANAGE,
            PERMISSIONS.ATTENDANCE_VIEW,
            PERMISSIONS.ATTENDANCE_UPDATE,
            PERMISSIONS.REPORTS_MANAGE,
            PERMISSIONS.TIMETABLE_CREATE,
            PERMISSIONS.TIMETABLE_UPDATE,
            PERMISSIONS.ANNOUNCEMENTS_CREATE,
            PERMISSIONS.LMS_VIEW,
            PERMISSIONS.LMS_CREATE,
        ],
    },

    [ROLES.DIRECTOR_OF_STUDIES]: {
        name: ROLES.DIRECTOR_OF_STUDIES,
        displayName: 'Director of Studies (DOS)',
        description: 'Academic planning, timetabling, and examination coordination',
        level: 20,
        type: 'school',
        color: 'cyan',
        assignableBy: [ROLES.PRINCIPAL, ROLES.DEPUTY_PRINCIPAL, ROLES.DEPUTY_ACADEMICS],
        permissions: [
            PERMISSIONS.STUDENTS_VIEW,
            PERMISSIONS.STUDENTS_UPDATE,
            PERMISSIONS.GRADES_MANAGE,
            PERMISSIONS.ATTENDANCE_VIEW,
            PERMISSIONS.ATTENDANCE_UPDATE,
            PERMISSIONS.REPORTS_VIEW,
            PERMISSIONS.REPORTS_CREATE,
            PERMISSIONS.TIMETABLE_CREATE,
            PERMISSIONS.TIMETABLE_UPDATE,
            PERMISSIONS.ANNOUNCEMENTS_VIEW,
            PERMISSIONS.ANNOUNCEMENTS_CREATE,
        ],
    },

    [ROLES.SENIOR_MASTER]: {
        name: ROLES.SENIOR_MASTER,
        displayName: 'Senior Master/Mistress',
        description: 'Student discipline, welfare, and co-curricular activities',
        level: 22,
        type: 'school',
        color: 'violet',
        assignableBy: [ROLES.PRINCIPAL, ROLES.DEPUTY_PRINCIPAL],
        permissions: [
            PERMISSIONS.STUDENTS_VIEW,
            PERMISSIONS.STUDENTS_UPDATE,
            PERMISSIONS.ATTENDANCE_VIEW,
            PERMISSIONS.ATTENDANCE_CREATE,
            PERMISSIONS.ATTENDANCE_UPDATE,
            PERMISSIONS.REPORTS_VIEW,
            PERMISSIONS.ANNOUNCEMENTS_VIEW,
            PERMISSIONS.ANNOUNCEMENTS_CREATE,
            PERMISSIONS.MESSAGES_VIEW,
            PERMISSIONS.MESSAGES_CREATE,
            PERMISSIONS.TRANSPORT_VIEW,
        ],
    },

    [ROLES.HOD]: {
        name: ROLES.HOD,
        displayName: 'Head of Department',
        description: 'Department head with subject oversight',
        level: 30,
        type: 'school',
        color: 'teal',
        assignableBy: [ROLES.PRINCIPAL, ROLES.DEPUTY_PRINCIPAL, ROLES.DEPUTY_ACADEMICS, ROLES.DIRECTOR_OF_STUDIES],
        permissions: [
            PERMISSIONS.STUDENTS_VIEW,
            PERMISSIONS.GRADES_VIEW,
            PERMISSIONS.GRADES_CREATE,
            PERMISSIONS.GRADES_UPDATE,
            PERMISSIONS.ATTENDANCE_VIEW,
            PERMISSIONS.ATTENDANCE_CREATE,
            PERMISSIONS.TIMETABLE_VIEW,
            PERMISSIONS.TIMETABLE_UPDATE,
            PERMISSIONS.REPORTS_VIEW,
            PERMISSIONS.REPORTS_CREATE,
            PERMISSIONS.LMS_VIEW,
            PERMISSIONS.LMS_CREATE,
        ],
    },

    [ROLES.GAMES_MASTER]: {
        name: ROLES.GAMES_MASTER,
        displayName: 'Games Master/Mistress',
        description: 'Sports and physical education coordinator',
        level: 32,
        type: 'school',
        color: 'orange',
        assignableBy: [ROLES.PRINCIPAL, ROLES.DEPUTY_PRINCIPAL, ROLES.SENIOR_MASTER],
        permissions: [
            PERMISSIONS.STUDENTS_VIEW,
            PERMISSIONS.ATTENDANCE_VIEW,
            PERMISSIONS.ATTENDANCE_CREATE,
            PERMISSIONS.ANNOUNCEMENTS_VIEW,
            PERMISSIONS.ANNOUNCEMENTS_CREATE,
            PERMISSIONS.MESSAGES_VIEW,
            PERMISSIONS.MESSAGES_CREATE,
        ],
    },

    [ROLES.DISCIPLINE_MASTER]: {
        name: ROLES.DISCIPLINE_MASTER,
        displayName: 'Discipline Master/Mistress',
        description: 'Student discipline and behavior management',
        level: 32,
        type: 'school',
        color: 'red',
        assignableBy: [ROLES.PRINCIPAL, ROLES.DEPUTY_PRINCIPAL, ROLES.SENIOR_MASTER],
        permissions: [
            PERMISSIONS.STUDENTS_VIEW,
            PERMISSIONS.STUDENTS_UPDATE,
            PERMISSIONS.ATTENDANCE_VIEW,
            PERMISSIONS.ATTENDANCE_CREATE,
            PERMISSIONS.REPORTS_VIEW,
            PERMISSIONS.MESSAGES_VIEW,
            PERMISSIONS.MESSAGES_CREATE,
        ],
    },

    [ROLES.ADMIN]: {
        name: ROLES.ADMIN,
        displayName: 'Administrator / Secretary',
        description: 'School administrative officer',
        level: 35,
        type: 'school',
        color: 'indigo',
        assignableBy: [ROLES.PRINCIPAL, ROLES.DEPUTY_PRINCIPAL],
        permissions: [
            PERMISSIONS.STUDENTS_VIEW,
            PERMISSIONS.STUDENTS_CREATE,
            PERMISSIONS.STUDENTS_UPDATE,
            PERMISSIONS.STAFF_VIEW,
            PERMISSIONS.USERS_VIEW,
            PERMISSIONS.USERS_CREATE,
            PERMISSIONS.FEES_VIEW,
            PERMISSIONS.PAYMENTS_VIEW,
            PERMISSIONS.REPORTS_VIEW,
            PERMISSIONS.SETTINGS_VIEW,
            PERMISSIONS.ANNOUNCEMENTS_VIEW,
            PERMISSIONS.ANNOUNCEMENTS_CREATE,
            PERMISSIONS.TIMETABLE_VIEW,
        ],
    },

    [ROLES.SCHOOL_ADMIN]: {
        name: ROLES.SCHOOL_ADMIN,
        displayName: 'School Administrator',
        description: 'School administrator (alias for admin)',
        level: 35,
        type: 'school',
        color: 'indigo',
        assignableBy: [ROLES.PRINCIPAL, ROLES.DEPUTY_PRINCIPAL],
        permissions: [
            PERMISSIONS.STUDENTS_VIEW,
            PERMISSIONS.STUDENTS_CREATE,
            PERMISSIONS.STUDENTS_UPDATE,
            PERMISSIONS.STAFF_VIEW,
            PERMISSIONS.USERS_VIEW,
            PERMISSIONS.USERS_CREATE,
            PERMISSIONS.FEES_VIEW,
            PERMISSIONS.PAYMENTS_VIEW,
            PERMISSIONS.REPORTS_VIEW,
            PERMISSIONS.SETTINGS_VIEW,
            PERMISSIONS.ANNOUNCEMENTS_VIEW,
            PERMISSIONS.ANNOUNCEMENTS_CREATE,
            PERMISSIONS.TIMETABLE_VIEW,
        ],
    },

    [ROLES.BURSAR]: {
        name: ROLES.BURSAR,
        displayName: 'Bursar / Finance Officer',
        description: 'Financial management and fee collection',
        level: 35,
        type: 'school',
        color: 'green',
        assignableBy: [ROLES.PRINCIPAL, ROLES.DEPUTY_PRINCIPAL, ROLES.SCHOOL_OWNER],
        permissions: [
            PERMISSIONS.STUDENTS_VIEW,
            PERMISSIONS.FEES_MANAGE,
            PERMISSIONS.PAYMENTS_MANAGE,
            PERMISSIONS.REPORTS_VIEW,
            PERMISSIONS.REPORTS_CREATE,
        ],
    },

    [ROLES.FINANCE]: {
        name: ROLES.FINANCE,
        displayName: 'Finance Officer',
        description: 'Finance role (alias for bursar)',
        level: 35,
        type: 'school',
        color: 'green',
        assignableBy: [ROLES.PRINCIPAL, ROLES.DEPUTY_PRINCIPAL, ROLES.SCHOOL_OWNER],
        permissions: [
            PERMISSIONS.STUDENTS_VIEW,
            PERMISSIONS.FEES_MANAGE,
            PERMISSIONS.PAYMENTS_MANAGE,
            PERMISSIONS.REPORTS_VIEW,
            PERMISSIONS.REPORTS_CREATE,
        ],
    },

    [ROLES.EXAM_OFFICER]: {
        name: ROLES.EXAM_OFFICER,
        displayName: 'Examination Officer',
        description: 'Examination coordination and management',
        level: 35,
        type: 'school',
        color: 'amber',
        assignableBy: [ROLES.PRINCIPAL, ROLES.DEPUTY_ACADEMICS, ROLES.DIRECTOR_OF_STUDIES],
        permissions: [
            PERMISSIONS.STUDENTS_VIEW,
            PERMISSIONS.GRADES_VIEW,
            PERMISSIONS.GRADES_CREATE,
            PERMISSIONS.GRADES_UPDATE,
            PERMISSIONS.REPORTS_VIEW,
            PERMISSIONS.REPORTS_CREATE,
            PERMISSIONS.TIMETABLE_VIEW,
        ],
    },

    [ROLES.CLASS_TEACHER]: {
        name: ROLES.CLASS_TEACHER,
        displayName: 'Class Teacher / Form Teacher',
        description: 'Class patron with student welfare responsibilities',
        level: 40,
        type: 'school',
        color: 'teal',
        assignableBy: [ROLES.PRINCIPAL, ROLES.DEPUTY_PRINCIPAL, ROLES.DEPUTY_ACADEMICS, ROLES.DIRECTOR_OF_STUDIES],
        permissions: [
            PERMISSIONS.STUDENTS_VIEW,
            PERMISSIONS.STUDENTS_UPDATE,
            PERMISSIONS.GRADES_VIEW,
            PERMISSIONS.GRADES_CREATE,
            PERMISSIONS.ATTENDANCE_VIEW,
            PERMISSIONS.ATTENDANCE_CREATE,
            PERMISSIONS.FEES_VIEW,
            PERMISSIONS.REPORTS_VIEW,
            PERMISSIONS.REPORTS_CREATE,
            PERMISSIONS.MESSAGES_VIEW,
            PERMISSIONS.MESSAGES_CREATE,
            PERMISSIONS.ANNOUNCEMENTS_VIEW,
            PERMISSIONS.TIMETABLE_VIEW,
        ],
    },

    [ROLES.TEACHER]: {
        name: ROLES.TEACHER,
        displayName: 'Subject Teacher',
        description: 'Teaching staff',
        level: 42,
        type: 'school',
        color: 'blue',
        assignableBy: [ROLES.PRINCIPAL, ROLES.DEPUTY_PRINCIPAL, ROLES.DEPUTY_ACADEMICS, ROLES.HOD],
        permissions: [
            PERMISSIONS.STUDENTS_VIEW,
            PERMISSIONS.GRADES_VIEW,
            PERMISSIONS.GRADES_CREATE,
            PERMISSIONS.ATTENDANCE_VIEW,
            PERMISSIONS.ATTENDANCE_CREATE,
            PERMISSIONS.REPORTS_VIEW,
            PERMISSIONS.MESSAGES_VIEW,
            PERMISSIONS.MESSAGES_CREATE,
            PERMISSIONS.ANNOUNCEMENTS_VIEW,
            PERMISSIONS.TIMETABLE_VIEW,
            PERMISSIONS.LMS_VIEW,
            PERMISSIONS.LMS_CREATE,
        ],
    },

    [ROLES.LIBRARIAN]: {
        name: ROLES.LIBRARIAN,
        displayName: 'Librarian',
        description: 'Library management',
        level: 50,
        type: 'support',
        color: 'amber',
        assignableBy: [ROLES.PRINCIPAL, ROLES.DEPUTY_PRINCIPAL, ROLES.ADMIN],
        permissions: [
            PERMISSIONS.STUDENTS_VIEW,
            PERMISSIONS.LIBRARY_VIEW,
            PERMISSIONS.LIBRARY_CREATE,
            PERMISSIONS.LIBRARY_UPDATE,
            PERMISSIONS.LIBRARY_DELETE,
            PERMISSIONS.REPORTS_VIEW,
        ],
    },

    [ROLES.LAB_TECHNICIAN]: {
        name: ROLES.LAB_TECHNICIAN,
        displayName: 'Laboratory Technician',
        description: 'Science laboratory management',
        level: 50,
        type: 'support',
        color: 'cyan',
        assignableBy: [ROLES.PRINCIPAL, ROLES.DEPUTY_PRINCIPAL, ROLES.HOD],
        permissions: [
            PERMISSIONS.STUDENTS_VIEW,
            PERMISSIONS.REPORTS_VIEW,
        ],
    },

    [ROLES.NURSE]: {
        name: ROLES.NURSE,
        displayName: 'School Nurse',
        description: 'Medical and health services',
        level: 50,
        type: 'support',
        color: 'pink',
        assignableBy: [ROLES.PRINCIPAL, ROLES.DEPUTY_PRINCIPAL, ROLES.ADMIN],
        permissions: [
            PERMISSIONS.STUDENTS_VIEW,
            PERMISSIONS.REPORTS_VIEW,
            PERMISSIONS.MESSAGES_VIEW,
            PERMISSIONS.MESSAGES_CREATE,
        ],
    },

    [ROLES.COUNSELOR]: {
        name: ROLES.COUNSELOR,
        displayName: 'Guidance & Counseling',
        description: 'Student counseling services',
        level: 50,
        type: 'support',
        color: 'violet',
        assignableBy: [ROLES.PRINCIPAL, ROLES.DEPUTY_PRINCIPAL, ROLES.SENIOR_MASTER],
        permissions: [
            PERMISSIONS.STUDENTS_VIEW,
            PERMISSIONS.REPORTS_VIEW,
            PERMISSIONS.MESSAGES_VIEW,
            PERMISSIONS.MESSAGES_CREATE,
        ],
    },

    [ROLES.MATRON]: {
        name: ROLES.MATRON,
        displayName: 'Matron',
        description: 'Girls boarding welfare and supervision',
        level: 52,
        type: 'support',
        color: 'pink',
        assignableBy: [ROLES.PRINCIPAL, ROLES.DEPUTY_PRINCIPAL, ROLES.SENIOR_MASTER],
        permissions: [
            PERMISSIONS.STUDENTS_VIEW,
            PERMISSIONS.ATTENDANCE_VIEW,
            PERMISSIONS.ATTENDANCE_CREATE,
            PERMISSIONS.MESSAGES_VIEW,
            PERMISSIONS.MESSAGES_CREATE,
        ],
    },

    [ROLES.PATRON]: {
        name: ROLES.PATRON,
        displayName: 'Patron',
        description: 'Boys boarding welfare and supervision',
        level: 52,
        type: 'support',
        color: 'blue',
        assignableBy: [ROLES.PRINCIPAL, ROLES.DEPUTY_PRINCIPAL, ROLES.SENIOR_MASTER],
        permissions: [
            PERMISSIONS.STUDENTS_VIEW,
            PERMISSIONS.ATTENDANCE_VIEW,
            PERMISSIONS.ATTENDANCE_CREATE,
            PERMISSIONS.MESSAGES_VIEW,
            PERMISSIONS.MESSAGES_CREATE,
        ],
    },

    [ROLES.WARDEN]: {
        name: ROLES.WARDEN,
        displayName: 'Hostel Warden',
        description: 'Boarding house supervision and security',
        level: 52,
        type: 'support',
        color: 'indigo',
        assignableBy: [ROLES.PRINCIPAL, ROLES.DEPUTY_PRINCIPAL, ROLES.SENIOR_MASTER],
        permissions: [
            PERMISSIONS.STUDENTS_VIEW,
            PERMISSIONS.ATTENDANCE_VIEW,
            PERMISSIONS.ATTENDANCE_CREATE,
            PERMISSIONS.MESSAGES_VIEW,
            PERMISSIONS.MESSAGES_CREATE,
        ],
    },

    [ROLES.SECURITY]: {
        name: ROLES.SECURITY,
        displayName: 'Security Personnel',
        description: 'School security and gate management',
        level: 60,
        type: 'support',
        color: 'gray',
        assignableBy: [ROLES.PRINCIPAL, ROLES.DEPUTY_PRINCIPAL, ROLES.ADMIN],
        permissions: [
            PERMISSIONS.STUDENTS_VIEW,
        ],
    },

    [ROLES.DRIVER]: {
        name: ROLES.DRIVER,
        displayName: 'School Driver',
        description: 'School bus/vehicle driver',
        level: 60,
        type: 'support',
        color: 'gray',
        assignableBy: [ROLES.PRINCIPAL, ROLES.DEPUTY_PRINCIPAL, ROLES.ADMIN],
        permissions: [
            PERMISSIONS.STUDENTS_VIEW,
            PERMISSIONS.TRANSPORT_VIEW,
        ],
    },

    [ROLES.STORE_KEEPER]: {
        name: ROLES.STORE_KEEPER,
        displayName: 'Store Keeper',
        description: 'School stores and inventory management',
        level: 55,
        type: 'support',
        color: 'amber',
        assignableBy: [ROLES.PRINCIPAL, ROLES.DEPUTY_PRINCIPAL, ROLES.BURSAR],
        permissions: [
            PERMISSIONS.REPORTS_VIEW,
        ],
    },

    [ROLES.COOK]: {
        name: ROLES.COOK,
        displayName: 'Kitchen Staff',
        description: 'School kitchen and meal preparation',
        level: 65,
        type: 'support',
        color: 'orange',
        assignableBy: [ROLES.PRINCIPAL, ROLES.DEPUTY_PRINCIPAL, ROLES.ADMIN, ROLES.MATRON],
        permissions: [],
    },

    [ROLES.CLEANER]: {
        name: ROLES.CLEANER,
        displayName: 'Sanitation Staff',
        description: 'School cleaning and sanitation',
        level: 70,
        type: 'support',
        color: 'gray',
        assignableBy: [ROLES.PRINCIPAL, ROLES.DEPUTY_PRINCIPAL, ROLES.ADMIN],
        permissions: [],
    },

    [ROLES.PARENT]: {
        name: ROLES.PARENT,
        displayName: 'Parent / Guardian',
        description: 'Parent or guardian of student(s)',
        level: 80,
        type: 'guardian',
        color: 'orange',
        isDefault: true,
        assignableBy: [ROLES.PRINCIPAL, ROLES.DEPUTY_PRINCIPAL, ROLES.ADMIN, ROLES.CLASS_TEACHER],
        permissions: [
            PERMISSIONS.STUDENTS_VIEW,
            PERMISSIONS.GRADES_VIEW,
            PERMISSIONS.ATTENDANCE_VIEW,
            PERMISSIONS.FEES_VIEW,
            PERMISSIONS.PAYMENTS_VIEW,
            PERMISSIONS.PAYMENTS_CREATE,
            PERMISSIONS.MESSAGES_VIEW,
            PERMISSIONS.MESSAGES_CREATE,
            PERMISSIONS.ANNOUNCEMENTS_VIEW,
            PERMISSIONS.TIMETABLE_VIEW,
        ],
    },

    [ROLES.STUDENT]: {
        name: ROLES.STUDENT,
        displayName: 'Student',
        description: 'Student account',
        level: 100,
        type: 'learner',
        color: 'gray',
        assignableBy: [ROLES.PRINCIPAL, ROLES.DEPUTY_PRINCIPAL, ROLES.ADMIN, ROLES.CLASS_TEACHER],
        permissions: [
            PERMISSIONS.GRADES_VIEW,
            PERMISSIONS.ATTENDANCE_VIEW,
            PERMISSIONS.FEES_VIEW,
            PERMISSIONS.ANNOUNCEMENTS_VIEW,
            PERMISSIONS.TIMETABLE_VIEW,
            PERMISSIONS.LIBRARY_VIEW,
            PERMISSIONS.LMS_VIEW,
            PERMISSIONS.MESSAGES_VIEW,
            PERMISSIONS.MESSAGES_CREATE,
        ],
    },

    // ============================================
    // UNIVERSITY / TERTIARY ROLE DEFINITIONS
    // ============================================

    [ROLES.VICE_CHANCELLOR]: {
        name: ROLES.VICE_CHANCELLOR,
        displayName: 'Vice Chancellor',
        description: 'Chief executive of the university',
        level: 12,
        type: 'school',
        color: 'purple',
        assignableBy: [ROLES.SCHOOL_OWNER, ROLES.PLATFORM_ADMIN],
        permissions: [
            PERMISSIONS.STUDENTS_MANAGE,
            PERMISSIONS.STAFF_MANAGE,
            PERMISSIONS.USERS_MANAGE,
            PERMISSIONS.FEES_MANAGE,
            PERMISSIONS.PAYMENTS_MANAGE,
            PERMISSIONS.GRADES_VIEW,
            PERMISSIONS.REPORTS_MANAGE,
            PERMISSIONS.SETTINGS_MANAGE,
            PERMISSIONS.ANNOUNCEMENTS_CREATE,
            PERMISSIONS.AUDIT_VIEW,
        ],
    },

    [ROLES.DEPUTY_VICE_CHANCELLOR]: {
        name: ROLES.DEPUTY_VICE_CHANCELLOR,
        displayName: 'Deputy Vice Chancellor',
        description: 'DVC (Academic/Administration/Finance)',
        level: 14,
        type: 'school',
        color: 'blue',
        assignableBy: [ROLES.VICE_CHANCELLOR, ROLES.SCHOOL_OWNER],
        permissions: [
            PERMISSIONS.STUDENTS_MANAGE,
            PERMISSIONS.STAFF_VIEW,
            PERMISSIONS.STAFF_UPDATE,
            PERMISSIONS.USERS_VIEW,
            PERMISSIONS.FEES_VIEW,
            PERMISSIONS.GRADES_VIEW,
            PERMISSIONS.REPORTS_MANAGE,
            PERMISSIONS.SETTINGS_VIEW,
            PERMISSIONS.ANNOUNCEMENTS_CREATE,
        ],
    },

    [ROLES.REGISTRAR]: {
        name: ROLES.REGISTRAR,
        displayName: 'Registrar',
        description: 'Chief administrator, student records management',
        level: 16,
        type: 'school',
        color: 'indigo',
        assignableBy: [ROLES.VICE_CHANCELLOR, ROLES.DEPUTY_VICE_CHANCELLOR],
        permissions: [
            PERMISSIONS.STUDENTS_MANAGE,
            PERMISSIONS.USERS_VIEW,
            PERMISSIONS.USERS_CREATE,
            PERMISSIONS.GRADES_VIEW,
            PERMISSIONS.ATTENDANCE_VIEW,
            PERMISSIONS.REPORTS_VIEW,
            PERMISSIONS.REPORTS_CREATE,
            PERMISSIONS.SETTINGS_VIEW,
        ],
    },

    [ROLES.UNIVERSITY_BURSAR]: {
        name: ROLES.UNIVERSITY_BURSAR,
        displayName: 'University Bursar',
        description: 'Chief financial officer of university',
        level: 16,
        type: 'school',
        color: 'green',
        assignableBy: [ROLES.VICE_CHANCELLOR, ROLES.DEPUTY_VICE_CHANCELLOR],
        permissions: [
            PERMISSIONS.STUDENTS_VIEW,
            PERMISSIONS.FEES_MANAGE,
            PERMISSIONS.PAYMENTS_MANAGE,
            PERMISSIONS.REPORTS_VIEW,
            PERMISSIONS.REPORTS_CREATE,
            PERMISSIONS.AUDIT_VIEW,
        ],
    },

    [ROLES.DEAN]: {
        name: ROLES.DEAN,
        displayName: 'Dean',
        description: 'Dean of Faculty/College/School',
        level: 20,
        type: 'school',
        color: 'cyan',
        assignableBy: [ROLES.VICE_CHANCELLOR, ROLES.DEPUTY_VICE_CHANCELLOR],
        permissions: [
            PERMISSIONS.STUDENTS_VIEW,
            PERMISSIONS.STUDENTS_UPDATE,
            PERMISSIONS.STAFF_VIEW,
            PERMISSIONS.GRADES_VIEW,
            PERMISSIONS.GRADES_UPDATE,
            PERMISSIONS.REPORTS_VIEW,
            PERMISSIONS.REPORTS_CREATE,
            PERMISSIONS.TIMETABLE_VIEW,
            PERMISSIONS.TIMETABLE_UPDATE,
            PERMISSIONS.ANNOUNCEMENTS_CREATE,
        ],
    },

    [ROLES.ASSOCIATE_DEAN]: {
        name: ROLES.ASSOCIATE_DEAN,
        displayName: 'Associate Dean',
        description: 'Deputy to Dean',
        level: 22,
        type: 'school',
        color: 'teal',
        assignableBy: [ROLES.VICE_CHANCELLOR, ROLES.DEPUTY_VICE_CHANCELLOR, ROLES.DEAN],
        permissions: [
            PERMISSIONS.STUDENTS_VIEW,
            PERMISSIONS.GRADES_VIEW,
            PERMISSIONS.GRADES_UPDATE,
            PERMISSIONS.ATTENDANCE_VIEW,
            PERMISSIONS.REPORTS_VIEW,
            PERMISSIONS.TIMETABLE_VIEW,
            PERMISSIONS.ANNOUNCEMENTS_VIEW,
        ],
    },

    [ROLES.DEPARTMENT_CHAIR]: {
        name: ROLES.DEPARTMENT_CHAIR,
        displayName: 'Department Chair',
        description: 'Head of Academic Department',
        level: 28,
        type: 'school',
        color: 'blue',
        assignableBy: [ROLES.VICE_CHANCELLOR, ROLES.DEPUTY_VICE_CHANCELLOR, ROLES.DEAN],
        permissions: [
            PERMISSIONS.STUDENTS_VIEW,
            PERMISSIONS.GRADES_VIEW,
            PERMISSIONS.GRADES_CREATE,
            PERMISSIONS.GRADES_UPDATE,
            PERMISSIONS.ATTENDANCE_VIEW,
            PERMISSIONS.TIMETABLE_VIEW,
            PERMISSIONS.TIMETABLE_UPDATE,
            PERMISSIONS.REPORTS_VIEW,
            PERMISSIONS.REPORTS_CREATE,
            PERMISSIONS.LMS_VIEW,
            PERMISSIONS.LMS_CREATE,
        ],
    },

    [ROLES.PROGRAM_COORDINATOR]: {
        name: ROLES.PROGRAM_COORDINATOR,
        displayName: 'Program Coordinator',
        description: 'Program/Course coordinator',
        level: 30,
        type: 'school',
        color: 'violet',
        assignableBy: [ROLES.DEAN, ROLES.ASSOCIATE_DEAN, ROLES.DEPARTMENT_CHAIR],
        permissions: [
            PERMISSIONS.STUDENTS_VIEW,
            PERMISSIONS.GRADES_VIEW,
            PERMISSIONS.GRADES_UPDATE,
            PERMISSIONS.TIMETABLE_VIEW,
            PERMISSIONS.REPORTS_VIEW,
            PERMISSIONS.LMS_VIEW,
        ],
    },

    [ROLES.PROFESSOR]: {
        name: ROLES.PROFESSOR,
        displayName: 'Professor',
        description: 'Full Professor',
        level: 35,
        type: 'school',
        color: 'purple',
        assignableBy: [ROLES.VICE_CHANCELLOR, ROLES.DEPUTY_VICE_CHANCELLOR, ROLES.REGISTRAR],
        permissions: [
            PERMISSIONS.STUDENTS_VIEW,
            PERMISSIONS.GRADES_VIEW,
            PERMISSIONS.GRADES_CREATE,
            PERMISSIONS.GRADES_UPDATE,
            PERMISSIONS.ATTENDANCE_VIEW,
            PERMISSIONS.ATTENDANCE_CREATE,
            PERMISSIONS.REPORTS_VIEW,
            PERMISSIONS.TIMETABLE_VIEW,
            PERMISSIONS.LMS_VIEW,
            PERMISSIONS.LMS_CREATE,
            PERMISSIONS.LMS_UPDATE,
            PERMISSIONS.MESSAGES_VIEW,
            PERMISSIONS.MESSAGES_CREATE,
        ],
    },

    [ROLES.ASSOCIATE_PROFESSOR]: {
        name: ROLES.ASSOCIATE_PROFESSOR,
        displayName: 'Associate Professor',
        description: 'Associate Professor',
        level: 38,
        type: 'school',
        color: 'blue',
        assignableBy: [ROLES.VICE_CHANCELLOR, ROLES.DEPUTY_VICE_CHANCELLOR, ROLES.REGISTRAR],
        permissions: [
            PERMISSIONS.STUDENTS_VIEW,
            PERMISSIONS.GRADES_VIEW,
            PERMISSIONS.GRADES_CREATE,
            PERMISSIONS.ATTENDANCE_VIEW,
            PERMISSIONS.ATTENDANCE_CREATE,
            PERMISSIONS.REPORTS_VIEW,
            PERMISSIONS.TIMETABLE_VIEW,
            PERMISSIONS.LMS_VIEW,
            PERMISSIONS.LMS_CREATE,
            PERMISSIONS.MESSAGES_VIEW,
            PERMISSIONS.MESSAGES_CREATE,
        ],
    },

    [ROLES.SENIOR_LECTURER]: {
        name: ROLES.SENIOR_LECTURER,
        displayName: 'Senior Lecturer',
        description: 'Senior Lecturer',
        level: 40,
        type: 'school',
        color: 'teal',
        assignableBy: [ROLES.DEAN, ROLES.DEPARTMENT_CHAIR, ROLES.REGISTRAR],
        permissions: [
            PERMISSIONS.STUDENTS_VIEW,
            PERMISSIONS.GRADES_VIEW,
            PERMISSIONS.GRADES_CREATE,
            PERMISSIONS.ATTENDANCE_VIEW,
            PERMISSIONS.ATTENDANCE_CREATE,
            PERMISSIONS.REPORTS_VIEW,
            PERMISSIONS.TIMETABLE_VIEW,
            PERMISSIONS.LMS_VIEW,
            PERMISSIONS.LMS_CREATE,
            PERMISSIONS.MESSAGES_VIEW,
            PERMISSIONS.MESSAGES_CREATE,
        ],
    },

    [ROLES.LECTURER]: {
        name: ROLES.LECTURER,
        displayName: 'Lecturer',
        description: 'Lecturer',
        level: 42,
        type: 'school',
        color: 'blue',
        assignableBy: [ROLES.DEAN, ROLES.DEPARTMENT_CHAIR, ROLES.REGISTRAR],
        permissions: [
            PERMISSIONS.STUDENTS_VIEW,
            PERMISSIONS.GRADES_VIEW,
            PERMISSIONS.GRADES_CREATE,
            PERMISSIONS.ATTENDANCE_VIEW,
            PERMISSIONS.ATTENDANCE_CREATE,
            PERMISSIONS.REPORTS_VIEW,
            PERMISSIONS.TIMETABLE_VIEW,
            PERMISSIONS.LMS_VIEW,
            PERMISSIONS.LMS_CREATE,
            PERMISSIONS.MESSAGES_VIEW,
            PERMISSIONS.MESSAGES_CREATE,
        ],
    },

    [ROLES.ASSISTANT_LECTURER]: {
        name: ROLES.ASSISTANT_LECTURER,
        displayName: 'Assistant Lecturer',
        description: 'Assistant Lecturer',
        level: 44,
        type: 'school',
        color: 'cyan',
        assignableBy: [ROLES.DEAN, ROLES.DEPARTMENT_CHAIR, ROLES.REGISTRAR],
        permissions: [
            PERMISSIONS.STUDENTS_VIEW,
            PERMISSIONS.GRADES_VIEW,
            PERMISSIONS.GRADES_CREATE,
            PERMISSIONS.ATTENDANCE_VIEW,
            PERMISSIONS.ATTENDANCE_CREATE,
            PERMISSIONS.TIMETABLE_VIEW,
            PERMISSIONS.LMS_VIEW,
            PERMISSIONS.MESSAGES_VIEW,
            PERMISSIONS.MESSAGES_CREATE,
        ],
    },

    [ROLES.TUTORIAL_ASSISTANT]: {
        name: ROLES.TUTORIAL_ASSISTANT,
        displayName: 'Tutorial Assistant',
        description: 'Graduate Fellow / Teaching Assistant',
        level: 48,
        type: 'school',
        color: 'gray',
        assignableBy: [ROLES.DEPARTMENT_CHAIR, ROLES.PROFESSOR, ROLES.SENIOR_LECTURER],
        permissions: [
            PERMISSIONS.STUDENTS_VIEW,
            PERMISSIONS.GRADES_VIEW,
            PERMISSIONS.ATTENDANCE_VIEW,
            PERMISSIONS.ATTENDANCE_CREATE,
            PERMISSIONS.TIMETABLE_VIEW,
            PERMISSIONS.LMS_VIEW,
            PERMISSIONS.MESSAGES_VIEW,
        ],
    },

    [ROLES.ACADEMIC_ADVISOR]: {
        name: ROLES.ACADEMIC_ADVISOR,
        displayName: 'Academic Advisor',
        description: 'Student academic counseling',
        level: 50,
        type: 'support',
        color: 'violet',
        assignableBy: [ROLES.DEAN, ROLES.REGISTRAR, ROLES.DEPARTMENT_CHAIR],
        permissions: [
            PERMISSIONS.STUDENTS_VIEW,
            PERMISSIONS.GRADES_VIEW,
            PERMISSIONS.ATTENDANCE_VIEW,
            PERMISSIONS.REPORTS_VIEW,
            PERMISSIONS.MESSAGES_VIEW,
            PERMISSIONS.MESSAGES_CREATE,
        ],
    },

    [ROLES.RESEARCH_ASSISTANT]: {
        name: ROLES.RESEARCH_ASSISTANT,
        displayName: 'Research Assistant',
        description: 'Research support staff',
        level: 52,
        type: 'support',
        color: 'cyan',
        assignableBy: [ROLES.PROFESSOR, ROLES.ASSOCIATE_PROFESSOR, ROLES.DEPARTMENT_CHAIR],
        permissions: [
            PERMISSIONS.STUDENTS_VIEW,
            PERMISSIONS.REPORTS_VIEW,
            PERMISSIONS.LMS_VIEW,
        ],
    },

    // ============================================
    // TVET ROLE DEFINITIONS
    // ============================================

    [ROLES.TVET_PRINCIPAL]: {
        name: ROLES.TVET_PRINCIPAL,
        displayName: 'TVET Principal',
        description: 'Principal of TVET institution',
        level: 15,
        type: 'school',
        color: 'blue',
        assignableBy: [ROLES.SCHOOL_OWNER, ROLES.PLATFORM_ADMIN],
        permissions: [
            PERMISSIONS.STUDENTS_MANAGE,
            PERMISSIONS.STAFF_MANAGE,
            PERMISSIONS.USERS_MANAGE,
            PERMISSIONS.FEES_VIEW,
            PERMISSIONS.FEES_UPDATE,
            PERMISSIONS.PAYMENTS_VIEW,
            PERMISSIONS.GRADES_VIEW,
            PERMISSIONS.GRADES_UPDATE,
            PERMISSIONS.ATTENDANCE_VIEW,
            PERMISSIONS.REPORTS_MANAGE,
            PERMISSIONS.SETTINGS_VIEW,
            PERMISSIONS.ANNOUNCEMENTS_CREATE,
            PERMISSIONS.TIMETABLE_CREATE,
            PERMISSIONS.AUDIT_VIEW,
        ],
    },

    [ROLES.TVET_DEPUTY]: {
        name: ROLES.TVET_DEPUTY,
        displayName: 'TVET Deputy Principal',
        description: 'Deputy Principal of TVET institution',
        level: 18,
        type: 'school',
        color: 'cyan',
        assignableBy: [ROLES.TVET_PRINCIPAL, ROLES.SCHOOL_OWNER],
        permissions: [
            PERMISSIONS.STUDENTS_MANAGE,
            PERMISSIONS.STAFF_VIEW,
            PERMISSIONS.STAFF_UPDATE,
            PERMISSIONS.USERS_VIEW,
            PERMISSIONS.GRADES_VIEW,
            PERMISSIONS.GRADES_UPDATE,
            PERMISSIONS.ATTENDANCE_VIEW,
            PERMISSIONS.ATTENDANCE_UPDATE,
            PERMISSIONS.REPORTS_VIEW,
            PERMISSIONS.REPORTS_CREATE,
            PERMISSIONS.TIMETABLE_VIEW,
            PERMISSIONS.TIMETABLE_UPDATE,
            PERMISSIONS.ANNOUNCEMENTS_CREATE,
        ],
    },

    [ROLES.TVET_REGISTRAR]: {
        name: ROLES.TVET_REGISTRAR,
        displayName: 'TVET Registrar',
        description: 'Academic registrar for TVET',
        level: 20,
        type: 'school',
        color: 'indigo',
        assignableBy: [ROLES.TVET_PRINCIPAL, ROLES.TVET_DEPUTY],
        permissions: [
            PERMISSIONS.STUDENTS_MANAGE,
            PERMISSIONS.USERS_VIEW,
            PERMISSIONS.USERS_CREATE,
            PERMISSIONS.GRADES_VIEW,
            PERMISSIONS.ATTENDANCE_VIEW,
            PERMISSIONS.REPORTS_VIEW,
            PERMISSIONS.REPORTS_CREATE,
        ],
    },

    [ROLES.HOD_TVET]: {
        name: ROLES.HOD_TVET,
        displayName: 'Head of Trade/Department',
        description: 'Head of vocational trade department',
        level: 28,
        type: 'school',
        color: 'teal',
        assignableBy: [ROLES.TVET_PRINCIPAL, ROLES.TVET_DEPUTY],
        permissions: [
            PERMISSIONS.STUDENTS_VIEW,
            PERMISSIONS.GRADES_VIEW,
            PERMISSIONS.GRADES_CREATE,
            PERMISSIONS.GRADES_UPDATE,
            PERMISSIONS.ATTENDANCE_VIEW,
            PERMISSIONS.ATTENDANCE_CREATE,
            PERMISSIONS.TIMETABLE_VIEW,
            PERMISSIONS.TIMETABLE_UPDATE,
            PERMISSIONS.REPORTS_VIEW,
            PERMISSIONS.REPORTS_CREATE,
        ],
    },

    [ROLES.INDUSTRIAL_LIAISON]: {
        name: ROLES.INDUSTRIAL_LIAISON,
        displayName: 'Industrial Liaison Officer',
        description: 'Industry relations and partnerships',
        level: 32,
        type: 'school',
        color: 'orange',
        assignableBy: [ROLES.TVET_PRINCIPAL, ROLES.TVET_DEPUTY],
        permissions: [
            PERMISSIONS.STUDENTS_VIEW,
            PERMISSIONS.REPORTS_VIEW,
            PERMISSIONS.MESSAGES_VIEW,
            PERMISSIONS.MESSAGES_CREATE,
            PERMISSIONS.ANNOUNCEMENTS_VIEW,
        ],
    },

    [ROLES.ATTACHMENT_COORDINATOR]: {
        name: ROLES.ATTACHMENT_COORDINATOR,
        displayName: 'Attachment Coordinator',
        description: 'Industrial attachment coordination',
        level: 35,
        type: 'school',
        color: 'violet',
        assignableBy: [ROLES.TVET_PRINCIPAL, ROLES.TVET_DEPUTY, ROLES.INDUSTRIAL_LIAISON],
        permissions: [
            PERMISSIONS.STUDENTS_VIEW,
            PERMISSIONS.ATTENDANCE_VIEW,
            PERMISSIONS.ATTENDANCE_CREATE,
            PERMISSIONS.REPORTS_VIEW,
            PERMISSIONS.MESSAGES_VIEW,
            PERMISSIONS.MESSAGES_CREATE,
        ],
    },

    [ROLES.CHIEF_INSTRUCTOR]: {
        name: ROLES.CHIEF_INSTRUCTOR,
        displayName: 'Chief Instructor',
        description: 'Senior vocational instructor',
        level: 38,
        type: 'school',
        color: 'blue',
        assignableBy: [ROLES.TVET_PRINCIPAL, ROLES.TVET_DEPUTY, ROLES.HOD_TVET],
        permissions: [
            PERMISSIONS.STUDENTS_VIEW,
            PERMISSIONS.GRADES_VIEW,
            PERMISSIONS.GRADES_CREATE,
            PERMISSIONS.GRADES_UPDATE,
            PERMISSIONS.ATTENDANCE_VIEW,
            PERMISSIONS.ATTENDANCE_CREATE,
            PERMISSIONS.TIMETABLE_VIEW,
            PERMISSIONS.REPORTS_VIEW,
            PERMISSIONS.MESSAGES_VIEW,
            PERMISSIONS.MESSAGES_CREATE,
            PERMISSIONS.LMS_VIEW,
            PERMISSIONS.LMS_CREATE,
        ],
    },

    [ROLES.INSTRUCTOR]: {
        name: ROLES.INSTRUCTOR,
        displayName: 'Instructor',
        description: 'Vocational instructor/trainer',
        level: 42,
        type: 'school',
        color: 'teal',
        assignableBy: [ROLES.TVET_PRINCIPAL, ROLES.TVET_DEPUTY, ROLES.HOD_TVET, ROLES.CHIEF_INSTRUCTOR],
        permissions: [
            PERMISSIONS.STUDENTS_VIEW,
            PERMISSIONS.GRADES_VIEW,
            PERMISSIONS.GRADES_CREATE,
            PERMISSIONS.ATTENDANCE_VIEW,
            PERMISSIONS.ATTENDANCE_CREATE,
            PERMISSIONS.TIMETABLE_VIEW,
            PERMISSIONS.REPORTS_VIEW,
            PERMISSIONS.MESSAGES_VIEW,
            PERMISSIONS.MESSAGES_CREATE,
            PERMISSIONS.LMS_VIEW,
            PERMISSIONS.LMS_CREATE,
        ],
    },

    [ROLES.WORKSHOP_SUPERVISOR]: {
        name: ROLES.WORKSHOP_SUPERVISOR,
        displayName: 'Workshop Supervisor',
        description: 'Workshop/practical supervision',
        level: 45,
        type: 'school',
        color: 'amber',
        assignableBy: [ROLES.TVET_PRINCIPAL, ROLES.TVET_DEPUTY, ROLES.HOD_TVET],
        permissions: [
            PERMISSIONS.STUDENTS_VIEW,
            PERMISSIONS.ATTENDANCE_VIEW,
            PERMISSIONS.ATTENDANCE_CREATE,
            PERMISSIONS.REPORTS_VIEW,
        ],
    },

    [ROLES.TECHNICIAN]: {
        name: ROLES.TECHNICIAN,
        displayName: 'Technician',
        description: 'Technical support for workshops/labs',
        level: 48,
        type: 'support',
        color: 'gray',
        assignableBy: [ROLES.TVET_PRINCIPAL, ROLES.TVET_DEPUTY, ROLES.HOD_TVET, ROLES.WORKSHOP_SUPERVISOR],
        permissions: [
            PERMISSIONS.STUDENTS_VIEW,
            PERMISSIONS.REPORTS_VIEW,
        ],
    },
};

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
 * Check if role A can manage role B (based on hierarchy)
 */
export function canManageRole(managerRole: Role, targetRole: Role): boolean {
    const manager = ROLE_DEFINITIONS[managerRole];
    const target = ROLE_DEFINITIONS[targetRole];

    if (!manager || !target) return false;

    // Lower level number = higher authority
    return manager.level < target.level;
}

/**
 * Check if a user with managerRole can ASSIGN targetRole
 * Uses explicit assignableBy list if defined, otherwise falls back to level check
 */
export function canAssignRole(managerRole: Role, targetRole: Role): boolean {
    const target = ROLE_DEFINITIONS[targetRole];
    
    if (!target) return false;
    
    // If assignableBy is defined, use explicit list
    if (target.assignableBy && target.assignableBy.length > 0) {
        return target.assignableBy.includes(managerRole);
    }
    
    // Fallback to level-based check
    return canManageRole(managerRole, targetRole);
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
 * Get all roles that can be managed by a given role
 */
export function getManageableRoles(role: Role): Role[] {
    const roleDefinition = ROLE_DEFINITIONS[role];
    if (!roleDefinition) return [];

    return Object.values(ROLES).filter(targetRole =>
        canManageRole(role, targetRole)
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
