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
export function mapOneRosterUserToStudent(user: OneRosterUser): any {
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
export function mapOneRosterUserToStaff(user: OneRosterUser): any {
  if (!['teacher', 'administrator', 'aide'].includes(user.role)) {
    throw new Error('User is not staff');
  }

  return {
    full_name: `${user.givenName} ${user.familyName}`.trim(),
    email: user.email,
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
export function parseOneRosterRow(row: any, entityType: OneRosterEntityType): any {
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

function parseOneRosterUser(row: any): OneRosterUser {
  return {
    sourcedId: row.sourcedId || row.sourcedid,
    status: row.status,
    dateLastModified: row.dateLastModified || row.datelastmodified,
    enabledUser: row.enabledUser || row.enableduser,
    givenName: row.givenName || row.givenname,
    familyName: row.familyName || row.familyname,
    middleName: row.middleName || row.middlename,
    identifier: row.identifier,
    email: row.email,
    sms: row.sms,
    phone: row.phone,
    role: (row.role || '').toLowerCase(),
    username: row.username,
    userIds: row.userIds || row.userids,
    grades: row.grades,
    password: row.password
  };
}

function parseOneRosterClass(row: any): OneRosterClass {
  return {
    sourcedId: row.sourcedId || row.sourcedid,
    status: row.status,
    dateLastModified: row.dateLastModified || row.datelastmodified,
    title: row.title,
    classCode: row.classCode || row.classcode,
    classType: row.classType || row.classtype,
    location: row.location,
    grades: row.grades,
    subjects: row.subjects,
    courseSourcedId: row.courseSourcedId || row.coursesourcedid,
    schoolSourcedId: row.schoolSourcedId || row.schoolsourcedid,
    termSourcedIds: row.termSourcedIds || row.termsourcedids,
    periods: row.periods
  };
}

function parseOneRosterEnrollment(row: any): OneRosterEnrollment {
  return {
    sourcedId: row.sourcedId || row.sourcedid,
    status: row.status,
    dateLastModified: row.dateLastModified || row.datelastmodified,
    classSourcedId: row.classSourcedId || row.classsourcedid,
    schoolSourcedId: row.schoolSourcedId || row.schoolsourcedid,
    userSourcedId: row.userSourcedId || row.usersourcedid,
    role: row.role,
    primary: row.primary,
    beginDate: row.beginDate || row.begindate,
    endDate: row.endDate || row.enddate
  };
}

/**
 * Get suggested mapping for OneRoster format
 */
export function getOneRosterMapping(entityType: OneRosterEntityType): Record<string, string> {
  if (entityType === 'users') {
    return {
      'sourcedId': 'external_system_id',
      'givenName': 'first_name',
      'familyName': 'last_name',
      'email': 'email',
      'sms': 'phone',
      'phone': 'phone',
      'identifier': 'admission_number',
      'role': 'role'
    };
  }
  return {};
}
