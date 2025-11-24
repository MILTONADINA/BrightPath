/**
 * OneRoster CSV Mapping Utilities
 * Maps OneRoster 1.1/1.2 format to internal schema
 * Spec: https://www.imsglobal.org/oneroster-v11-final-specification
 */

export type OneRosterEntityType = 'users' | 'classes' | 'enrollments' | 'orgs';

export interface OneRosterUser {
  sourcedId: string;
  status: 'active' | 'tobedeleted';
  dateLastModified: string;
  enabledUser: 'true' | 'false';
  givenName: string;
  familyName: string;
  middleName?: string;
  identifier?: string;
  email?: string;
  sms?: string;
  phone?: string;
  role: 'student' | 'teacher' | 'administrator' | 'aide' | 'guardian' | 'parent';
  username?: string;
  userIds?: string; // JSON string
  grades?: string; // comma-separated
  password?: string;
}

export interface OneRosterClass {
  sourcedId: string;
  status: 'active' | 'tobedeleted';
  dateLastModified: string;
  title: string;
  classCode?: string;
  classType: 'homeroom' | 'scheduled';
  location?: string;
  grades?: string;
  subjects?: string;
  courseSourcedId?: string;
  schoolSourcedId: string;
  termSourcedIds?: string;
  periods?: string;
}

export interface OneRosterEnrollment {
  sourcedId: string;
  status: 'active' | 'tobedeleted';
  dateLastModified: string;
  classSourcedId: string;
  schoolSourcedId: string;
  userSourcedId: string;
  role: 'student' | 'teacher' | 'aide';
  primary?: 'true' | 'false';
  beginDate?: string;
  endDate?: string;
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
export function mapOneRosterUserToStaff(user: OneRosterUser): {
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
    email: user.email || `${user.sourcedId}@placeholder.local`,
    phone: user.sms || user.phone || null,
    role: mapOneRosterRoleToAppRole(user.role),
    external_system_id: user.sourcedId,
    external_source: 'oneroster',
    hire_date: new Date().toISOString().split('T')[0], // OneRoster doesn't have hire date
  };
}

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
 * Detect if CSV is OneRoster format by checking headers
 */
export function isOneRosterFormat(headers: string[]): { isOneRoster: boolean; entityType?: OneRosterEntityType } {
  const lowerHeaders = headers.map(h => h.toLowerCase());

  // Users.csv
  if (lowerHeaders.includes('sourcedid') &&
      lowerHeaders.includes('givenname') &&
      lowerHeaders.includes('familyname') &&
      lowerHeaders.includes('role')) {
    return { isOneRoster: true, entityType: 'users' };
  }

  // Classes.csv
  if (lowerHeaders.includes('sourcedid') &&
      lowerHeaders.includes('title') &&
      lowerHeaders.includes('classtype') &&
      lowerHeaders.includes('schoolsourcedid')) {
    return { isOneRoster: true, entityType: 'classes' };
  }

  // Enrollments.csv
  if (lowerHeaders.includes('classsourcedid') &&
      lowerHeaders.includes('usersourcedid') &&
      lowerHeaders.includes('schoolsourcedid')) {
    return { isOneRoster: true, entityType: 'enrollments' };
  }

  return { isOneRoster: false };
}

/**
 * Parse OneRoster CSV row based on entity type
 */
export function parseOneRosterRow(row: Record<string, unknown>, entityType: OneRosterEntityType): OneRosterUser | OneRosterClass | OneRosterEnrollment {
  switch (entityType) {
    case 'users':
      return parseOneRosterUser(row);
    case 'classes':
      return parseOneRosterClass(row);
    case 'enrollments':
      return parseOneRosterEnrollment(row);
    default:
      throw new Error(`Unsupported OneRoster entity type: ${entityType}`);
  }
}

function parseOneRosterUser(row: Record<string, unknown>): OneRosterUser {
  const r = row as any;
  return {
    sourcedId: (r.sourcedId || r.sourcedid) as string,
    status: (r.status as OneRosterUser['status']) ?? 'active',
    dateLastModified: (r.dateLastModified || r.datelastmodified) as string,
    enabledUser: (r.enabledUser || r.enableduser) as OneRosterUser['enabledUser'],
    givenName: (r.givenName || r.givenname) as string,
    familyName: (r.familyName || r.familyname) as string,
    middleName: (r.middleName || r.middlename) as string | undefined,
    identifier: r.identifier as string | undefined,
    email: r.email as string | undefined,
    sms: r.sms as string | undefined,
    phone: r.phone as string | undefined,
    role: String(r.role || '').toLowerCase() as OneRosterUser['role'],
    username: r.username as string | undefined,
    userIds: (r.userIds || r.userids) as string | undefined,
    grades: r.grades as string | undefined,
    password: r.password as string | undefined,
  };
}

function parseOneRosterClass(row: Record<string, unknown>): OneRosterClass {
  const r = row as any;
  return {
    sourcedId: (r.sourcedId || r.sourcedid) as string,
    status: (r.status as OneRosterClass['status']) ?? 'active',
    dateLastModified: (r.dateLastModified || r.datelastmodified) as string,
    title: r.title as string,
    classCode: (r.classCode || r.classcode) as string | undefined,
    classType: (r.classType || r.classtype) as OneRosterClass['classType'],
    location: r.location as string | undefined,
    grades: r.grades as string | undefined,
    subjects: r.subjects as string | undefined,
    courseSourcedId: (r.courseSourcedId || r.coursesourcedid) as string | undefined,
    schoolSourcedId: (r.schoolSourcedId || r.schoolsourcedid) as string,
    termSourcedIds: (r.termSourcedIds || r.termsourcedids) as string | undefined,
    periods: r.periods as string | undefined,
  };
}

function parseOneRosterEnrollment(row: Record<string, unknown>): OneRosterEnrollment {
  const r = row as any;
  return {
    sourcedId: (r.sourcedId || r.sourcedid) as string,
    status: (r.status as OneRosterEnrollment['status']) ?? 'active',
    dateLastModified: (r.dateLastModified || r.datelastmodified) as string,
    classSourcedId: (r.classSourcedId || r.classsourcedid) as string,
    schoolSourcedId: (r.schoolSourcedId || r.schoolsourcedid) as string,
    userSourcedId: (r.userSourcedId || r.usersourcedid) as string,
    role: r.role as OneRosterEnrollment['role'],
    primary: r.primary as OneRosterEnrollment['primary'],
    beginDate: (r.beginDate || r.begindate) as string | undefined,
    endDate: (r.endDate || r.enddate) as string | undefined,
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
export function mapOneRosterEnrollmentToInternal(enrollment: OneRosterEnrollment): {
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
    enrollment_date: enrollment.beginDate || new Date().toISOString().split('T')[0],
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
        'classSourcedId': 'class_section_id',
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

/**
 * Validate OneRoster data completeness
 */
export function validateOneRosterData(row: unknown, entityType: OneRosterEntityType): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  const r = row as Record<string, unknown>;

  if (entityType === 'users') {
    if (!r.sourcedId && !r.sourcedid) errors.push('Missing required field: sourcedId');
    if (!r.givenName && !r.givenname) errors.push('Missing required field: givenName');
    if (!r.familyName && !r.familyname) errors.push('Missing required field: familyName');
    if (!r.role) errors.push('Missing required field: role');
  } else if (entityType === 'classes') {
    if (!r.sourcedId && !r.sourcedid) errors.push('Missing required field: sourcedId');
    if (!r.title) errors.push('Missing required field: title');
    if (!r.classType && !r.classtype) errors.push('Missing required field: classType');
    if (!r.schoolSourcedId && !r.schoolsourcedid) errors.push('Missing required field: schoolSourcedId');
  } else if (entityType === 'enrollments') {
    if (!r.sourcedId && !r.sourcedid) errors.push('Missing required field: sourcedId');
    if (!r.classSourcedId && !r.classsourcedid) errors.push('Missing required field: classSourcedId');
    if (!r.userSourcedId && !r.usersourcedid) errors.push('Missing required field: userSourcedId');
    if (!r.role) errors.push('Missing required field: role');
  }

  return {
    valid: errors.length === 0,
    errors
  };
}
