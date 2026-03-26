/**
 * Test fixtures for RBAC testing
 * Use these to create consistent test data
 */

export const mockRoles = {
  platformAdmin: {
    role: "platform_admin",
    role_level: 100,
    display_name: "Platform Administrator",
  },
  owner: {
    role: "owner",
    role_level: 90,
    display_name: "Network Owner",
  },
  admin: {
    role: "admin",
    role_level: 80,
    display_name: "School Administrator",
  },
  principal: {
    role: "principal",
    role_level: 70,
    display_name: "Principal",
  },
  examOfficer: {
    role: "exam_officer",
    role_level: 70,
    display_name: "Exam Officer",
  },
  hod: {
    role: "hod",
    role_level: 60,
    display_name: "Head of Department",
  },
  financeOfficer: {
    role: "finance",
    role_level: 50,
    display_name: "Finance Officer",
  },
  teacher: {
    role: "teacher",
    role_level: 40,
    display_name: "Teacher",
  },
  parent: {
    role: "parent",
    role_level: 30,
    display_name: "Parent/Guardian",
  },
  student: {
    role: "student",
    role_level: 20,
    display_name: "Student",
  },
};

export const mockSchool = {
  id: "school-001",
  name: "Test High School",
  type: "secondary",
  tenant_id: "tenant-001",
};

export const mockDepartment = {
  id: "dept-001",
  name: "Mathematics",
  code: "MATH",
  school_id: "school-001",
};

export const mockClassSection = {
  id: "class-001",
  name: "Form 4A",
  program_id: "program-001",
};

export const mockTeacher = {
  id: "teacher-001",
  profile_id: "profile-teacher-001",
  employee_number: "EMP-001",
  department_id: "dept-001",
};

export const mockStudent = {
  id: "student-001",
  profile_id: "profile-student-001",
  admission_number: "ADM-2024-001",
  status: "active",
};

export const mockAssessment = {
  id: "assessment-001",
  name: "Mid-Term Exam",
  course_id: "course-001",
  class_section_id: "class-001",
  term_id: "term-001",
  assessment_type: "exam",
  total_marks: 100,
  passing_marks: 40,
  grade_status: "draft",
  workflow_status: "draft",
};

export const mockGrade = {
  id: "grade-001",
  assessment_id: "assessment-001",
  student_id: "student-001",
  score: 85,
  remarks: "Excellent performance",
};

export const mockUserRoleAssignments = {
  adminRole: {
    user_id: "user-admin-001",
    role: "admin",
    tenant_id: "tenant-001",
    school_id: "school-001",
    is_hod: false,
  },
  hodRole: {
    user_id: "user-hod-001",
    role: "hod",
    tenant_id: "tenant-001",
    school_id: "school-001",
    department_id: "dept-001",
    is_hod: true,
  },
  teacherRole: {
    user_id: "user-teacher-001",
    role: "teacher",
    tenant_id: "tenant-001",
    school_id: "school-001",
    department_id: "dept-001",
    is_hod: false,
  },
};

export const gradeWorkflowTransitions = [
  {
    from: "draft",
    to: "submitted",
    action: "submit",
    requiredLevel: 40,
    requiredRole: "teacher",
  },
  {
    from: "submitted",
    to: "hod_verified",
    action: "hod_verify",
    requiredLevel: 60,
    requiredRole: "hod",
  },
  {
    from: "hod_verified",
    to: "exam_verified",
    action: "exam_verify",
    requiredLevel: 70,
    requiredRole: "exam_officer",
  },
  {
    from: "exam_verified",
    to: "released",
    action: "release",
    requiredLevel: 70,
    requiredRole: "principal",
  },
];

export const messagingScopes = {
  teacher: {
    canSendBulk: true,
    maxRecipients: 100,
    allowedRecipientRoles: ["student", "parent"],
    mustBeOwnStudents: true,
  },
  hod: {
    canSendBulk: true,
    maxRecipients: 200,
    allowedRecipientRoles: ["teacher", "student", "parent"],
    scopeRequired: "department",
  },
  principal: {
    canSendBulk: true,
    maxRecipients: 1000,
    allowedRecipientRoles: ["teacher", "student", "parent", "admin"],
    scopeRequired: null,
  },
  parent: {
    canSendBulk: false,
    maxRecipients: 5,
    allowedRecipientRoles: ["teacher", "principal"],
    mustBeOwnTeachers: true,
  },
};

/**
 * Helper to create a complete user context for testing
 */
export function createTestUserContext(
  roleLevel: number,
  options: {
    isHOD?: boolean;
    departmentId?: string;
    schoolId?: string;
    tenantId?: string;
  } = {}
) {
  return {
    userId: `user-${roleLevel}-001`,
    roleLevel,
    isHOD: options.isHOD || false,
    departmentId: options.departmentId || null,
    schoolId: options.schoolId || "school-001",
    tenantId: options.tenantId || "tenant-001",
  };
}

/**
 * Test cases for RLS policy verification
 */
export const rlsTestCases = {
  grades: [
    {
      scenario: "Teacher can view grades for their sections",
      userRole: "teacher",
      userLevel: 40,
      expectedAccess: true,
      conditions: ["teaches_section = true"],
    },
    {
      scenario: "Teacher cannot view grades for other sections",
      userRole: "teacher",
      userLevel: 40,
      expectedAccess: false,
      conditions: ["teaches_section = false"],
    },
    {
      scenario: "HOD can view department grades",
      userRole: "hod",
      userLevel: 60,
      expectedAccess: true,
      conditions: ["is_hod_of_dept = true"],
    },
    {
      scenario: "Principal can view all grades",
      userRole: "principal",
      userLevel: 70,
      expectedAccess: true,
      conditions: [],
    },
    {
      scenario: "Student can view only released grades",
      userRole: "student",
      userLevel: 20,
      expectedAccess: true,
      conditions: ["workflow_status = 'released'", "is_own_grade = true"],
    },
  ],
  messaging: [
    {
      scenario: "Teacher can message students in their classes",
      userRole: "teacher",
      userLevel: 40,
      expectedAccess: true,
      conditions: ["recipient_in_own_classes = true"],
    },
    {
      scenario: "Teacher cannot message students in other classes",
      userRole: "teacher",
      userLevel: 40,
      expectedAccess: false,
      conditions: ["recipient_in_own_classes = false"],
    },
    {
      scenario: "Parent can message class teacher",
      userRole: "parent",
      userLevel: 30,
      expectedAccess: true,
      conditions: ["recipient_is_class_teacher = true", "is_bulk = false"],
    },
    {
      scenario: "Parent cannot send bulk messages",
      userRole: "parent",
      userLevel: 30,
      expectedAccess: false,
      conditions: ["is_bulk = true"],
    },
  ],
};
