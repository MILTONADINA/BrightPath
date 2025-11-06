/**
 * OneRoster CSV mapping support
 * Maps OneRoster fields to SchoolHub native schema
 */

export interface OneRosterUser {
  sourcedId: string;
  status: string;
  dateLastModified: string;
  enabledUser: string;
  username: string;
  userIds?: string;
  givenName: string;
  familyName: string;
  middleName?: string;
  identifier?: string;
  email?: string;
  sms?: string;
  phone?: string;
  role: string; // student, teacher, administrator, aide, guardian
  grades?: string;
}

export interface OneRosterEnrollment {
  sourcedId: string;
  status: string;
  dateLastModified: string;
  classSourcedId: string;
  schoolSourcedId: string;
  userSourcedId: string;
  role: string; // student, teacher
  primary: string; // true/false
  beginDate?: string;
  endDate?: string;
}

/**
 * Map OneRoster user role to SchoolHub app_role
 */
export function mapOneRosterRole(role: string): string {
  const roleMap: Record<string, string> = {
    student: "student",
    teacher: "teacher",
    administrator: "admin",
    principal: "principal",
    parent: "parent",
    guardian: "parent",
  };

  return roleMap[role.toLowerCase()] || "student";
}

/**
 * Convert OneRoster user to SchoolHub student format
 */
export function mapOneRosterUserToStudent(user: OneRosterUser): unknown{
  if (user.role.toLowerCase() !== "student") {
    throw new Error(`User ${user.sourcedId} is not a student`);
  }

  return {
    full_name: `${user.givenName} ${user.familyName}`.trim(),
    email: user.email || undefined,
    phone: user.sms || user.phone || undefined,
    admission_number: user.identifier || user.sourcedId,
    admission_date: user.dateLastModified?.split("T")[0] || new Date().toISOString().split("T")[0],
    status: user.status === "active" && user.enabledUser === "true" ? "active" : "inactive",
  };
}

/**
 * Convert OneRoster user to SchoolHub staff format
 */
export function mapOneRosterUserToStaff(user: OneRosterUser): unknown{
  const role = mapOneRosterRole(user.role);

  if (role === "student" || role === "parent") {
    throw new Error(`User ${user.sourcedId} is not staff`);
  }

  return {
    full_name: `${user.givenName} ${user.familyName}`.trim(),
    email: user.email || undefined,
    phone: user.sms || user.phone || undefined,
    role,
    hire_date: user.dateLastModified?.split("T")[0] || new Date().toISOString().split("T")[0],
  };
}

/**
 * Detect if CSV is OneRoster format
 */
export function detectOneRosterFormat(headers: string[]): boolean {
  const oneRosterHeaders = [
    "sourcedId",
    "status",
    "dateLastModified",
    "givenName",
    "familyName",
  ];

  return oneRosterHeaders.every((h) =>
    headers.some((header) => header.toLowerCase() === h.toLowerCase())
  );
}
