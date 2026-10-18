import type {
  OneRosterEntityType,
  OneRosterUser,
  OneRosterClass,
  OneRosterEnrollment,
} from "./types";

/**
 * Map OneRoster role to internal app role
 */
function mapOneRosterRoleToAppRole(role: string): string {
  const roleMap: Record<string, string> = {
    'teacher': 'teacher',
    'administrator': 'admin',
    'aide': 'teacher'
  };
  return roleMap[role] || 'teacher';
}

/**
 * Map OneRoster user to internal student format
 */
export function mapOneRosterUserToStudent(user: OneRosterUser): {
  full_name: string;
  email: string | null;
  phone: string | null;
  admission_number: string;
  external_system_id: string;
  external_source: string;
  status: 'active' | 'inactive';
} {
  if (user.role !== 'student') {
    throw new Error('User is not a student');
  }

  return {
    full_name: `${user.givenName} ${user.familyName}`.trim(),
    email: user.email || null,
    phone: user.sms || user.phone || null,
    admission_number: user.identifier || user.sourcedId,
    external_system_id: user.sourcedId,
    external_source: 'oneroster',
    status: user.status === 'active' ? 'active' : 'inactive',
    // OneRoster doesn't have guardian info in users.csv - handle separately
  };
}

/**
 * Map OneRoster user to internal staff format
 */
export function mapOneRosterUserToStaff(user: OneRosterUser, tenantDay: string): {
  full_name: string;
  email: string;
  phone: string | null;
  role: string;
  external_system_id: string;
  external_source: string;
  hire_date: string;
} {
  if (!['teacher', 'administrator', 'aide'].includes(user.role)) {
    throw new Error('User is not staff');
  }

  return {
    full_name: `${user.givenName} ${user.familyName}`.trim(),
    email: user.email!,
    phone: user.sms || user.phone || null,
    role: mapOneRosterRoleToAppRole(user.role),
    external_system_id: user.sourcedId,
    external_source: 'oneroster',
    // OneRoster has no hire day; pure mapping must use the tenant-calendar day
    // supplied by its caller, never UTC/device state (INV-TIME-001).
    hire_date: tenantDay,
  };
}

/**
 * Map OneRoster class to internal class section format
 */
export function mapOneRosterClassToSection(cls: OneRosterClass): {
  name: string;
  section_code: string;
  external_system_id: string;
  external_source: string;
  location: string | null;
  status: 'active' | 'inactive';
  class_type: string;
  metadata: {
    grades: string[];
    subjects: string[];
    course_id?: string;
    term_ids: string[];
    periods: string[];
  };
} {
  return {
    name: cls.title,
    section_code: cls.classCode || cls.sourcedId,
    external_system_id: cls.sourcedId,
    external_source: 'oneroster',
    location: cls.location || null,
    status: cls.status === 'active' ? 'active' : 'inactive',
    class_type: cls.classType,
    // grades and subjects need to be parsed from comma-separated strings
    metadata: {
      grades: cls.grades?.split(',').map(g => g.trim()) || [],
      subjects: cls.subjects?.split(',').map(s => s.trim()) || [],
      course_id: cls.courseSourcedId,
      term_ids: cls.termSourcedIds?.split(',').map(t => t.trim()) || [],
      periods: cls.periods?.split(',').map(p => p.trim()) || []
    }
  };
}

/**
 * Map OneRoster enrollment to internal enrollment format
 */
export function mapOneRosterEnrollmentToInternal(enrollment: OneRosterEnrollment, tenantDay: string): {
  student_external_id: string;
  class_external_id: string;
  role: string;
  is_primary: boolean;
  enrollment_date: string;
  end_date: string | null;
  status: 'active' | 'inactive';
  external_system_id: string;
  external_source: string;
} {
  return {
    student_external_id: enrollment.userSourcedId,
    class_external_id: enrollment.classSourcedId,
    role: enrollment.role,
    is_primary: enrollment.primary === 'true',
    // `student_enrollments.enrollment_date` is @db.Date (schema + live DDL).
    // The fallback is therefore caller-resolved tenant time (INV-TIME-001).
    enrollment_date: enrollment.beginDate || tenantDay,
    end_date: enrollment.endDate || null,
    status: enrollment.status === 'active' ? 'active' : 'inactive',
    external_system_id: enrollment.sourcedId,
    external_source: 'oneroster'
  };
}

/**
 * Get suggested mapping for OneRoster format
 */
export function getOneRosterMapping(entityType: OneRosterEntityType): Record<string, string> {
  switch (entityType) {
    case 'users':
      return {
        'sourcedId': 'external_system_id',
        'givenName': 'first_name',
        'familyName': 'last_name',
        'middleName': 'middle_name',
        'email': 'email',
        'sms': 'phone',
        'phone': 'phone',
        'identifier': 'admission_number',
        'role': 'role',
        'username': 'username',
        'status': 'status'
      };
    case 'classes':
      return {
        'sourcedId': 'external_system_id',
        'title': 'name',
        'classCode': 'section_code',
        'classType': 'class_type',
        'location': 'location',
        'grades': 'grades',
        'subjects': 'subjects',
        'courseSourcedId': 'course_id',
        'schoolSourcedId': 'school_id',
        'status': 'status'
      };
    case 'enrollments':
      return {
        'sourcedId': 'external_system_id',
        'userSourcedId': 'student_id',
        'classSourcedId': 'class_id',
        'role': 'role',
        'primary': 'is_primary',
        'beginDate': 'enrollment_date',
        'endDate': 'end_date',
        'status': 'status'
      };
    default:
      return {};
  }
}
