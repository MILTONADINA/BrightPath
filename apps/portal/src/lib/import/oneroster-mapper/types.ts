/**
 * OneRoster CSV Mapping Types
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
