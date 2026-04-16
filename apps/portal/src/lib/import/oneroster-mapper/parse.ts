import type {
  OneRosterEntityType,
  OneRosterUser,
  OneRosterClass,
  OneRosterEnrollment,
} from "./types";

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
  return {
    sourcedId: (row.sourcedId || row.sourcedid) as string,
    status: row.status as OneRosterUser['status'],
    dateLastModified: (row.dateLastModified || row.datelastmodified) as string,
    enabledUser: (row.enabledUser || row.enableduser) as OneRosterUser['enabledUser'],
    givenName: (row.givenName || row.givenname) as string,
    familyName: (row.familyName || row.familyname) as string,
    middleName: (row.middleName || row.middlename) as string | undefined,
    identifier: row.identifier as string | undefined,
    email: row.email as string | undefined,
    sms: row.sms as string | undefined,
    phone: row.phone as string | undefined,
    role: ((row.role as string) || '').toLowerCase() as OneRosterUser['role'],
    username: row.username as string | undefined,
    userIds: (row.userIds || row.userids) as string | undefined,
    grades: row.grades as string | undefined,
    password: row.password as string | undefined,
  };
}

function parseOneRosterClass(row: Record<string, unknown>): OneRosterClass {
  return {
    sourcedId: (row.sourcedId || row.sourcedid) as string,
    status: row.status as OneRosterClass['status'],
    dateLastModified: (row.dateLastModified || row.datelastmodified) as string,
    title: row.title as string,
    classCode: (row.classCode || row.classcode) as string | undefined,
    classType: (row.classType || row.classtype) as OneRosterClass['classType'],
    location: row.location as string | undefined,
    grades: row.grades as string | undefined,
    subjects: row.subjects as string | undefined,
    courseSourcedId: (row.courseSourcedId || row.coursesourcedid) as string | undefined,
    schoolSourcedId: (row.schoolSourcedId || row.schoolsourcedid) as string,
    termSourcedIds: (row.termSourcedIds || row.termsourcedids) as string | undefined,
    periods: row.periods as string | undefined,
  };
}

function parseOneRosterEnrollment(row: Record<string, unknown>): OneRosterEnrollment {
  return {
    sourcedId: (row.sourcedId || row.sourcedid) as string,
    status: row.status as OneRosterEnrollment['status'],
    dateLastModified: (row.dateLastModified || row.datelastmodified) as string,
    classSourcedId: (row.classSourcedId || row.classsourcedid) as string,
    schoolSourcedId: (row.schoolSourcedId || row.schoolsourcedid) as string,
    userSourcedId: (row.userSourcedId || row.usersourcedid) as string,
    role: row.role as OneRosterEnrollment['role'],
    primary: row.primary as OneRosterEnrollment['primary'],
    beginDate: (row.beginDate || row.begindate) as string | undefined,
    endDate: (row.endDate || row.enddate) as string | undefined,
  };
}

/**
 * Validate OneRoster data completeness
 */
export function validateOneRosterData(row: Record<string, unknown>, entityType: OneRosterEntityType): { valid: boolean; errors: string[] } {
  const errors: string[] = [];

  if (entityType === 'users') {
    if (!row.sourcedId && !row.sourcedid) errors.push('Missing required field: sourcedId');
    if (!row.givenName && !row.givenname) errors.push('Missing required field: givenName');
    if (!row.familyName && !row.familyname) errors.push('Missing required field: familyName');
    if (!row.role) errors.push('Missing required field: role');
  } else if (entityType === 'classes') {
    if (!row.sourcedId && !row.sourcedid) errors.push('Missing required field: sourcedId');
    if (!row.title) errors.push('Missing required field: title');
    if (!row.classType && !row.classtype) errors.push('Missing required field: classType');
    if (!row.schoolSourcedId && !row.schoolsourcedid) errors.push('Missing required field: schoolSourcedId');
  } else if (entityType === 'enrollments') {
    if (!row.sourcedId && !row.sourcedid) errors.push('Missing required field: sourcedId');
    if (!row.classSourcedId && !row.classsourcedid) errors.push('Missing required field: classSourcedId');
    if (!row.userSourcedId && !row.usersourcedid) errors.push('Missing required field: userSourcedId');
    if (!row.role) errors.push('Missing required field: role');
  }

  return {
    valid: errors.length === 0,
    errors
  };
}
