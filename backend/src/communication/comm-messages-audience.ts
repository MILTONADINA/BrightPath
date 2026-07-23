// Audience helpers for CommunicationExtendedMessagesService, split out to keep
// the service under the god-file line cap.

/**
 * Resolve a singular role (e.g. 'parent') to its broad audience label so the
 * admin-only / teacher→parent / mass-approval gates see the true fan-out breadth.
 */
export function canonicalAudience(recipientType: string): string {
  const k = String(recipientType).trim().toLowerCase();
  if (k === 'parent') return 'all_parents';
  if (k === 'student') return 'all_students';
  if (['teacher', 'class_teacher', 'hod', 'hod_tvet'].includes(k))
    return 'all_teachers';
  if (['admin', 'school_admin', 'finance', 'bursar', 'principal'].includes(k))
    return 'all_staff';
  return k;
}

// R77: the full school-leadership set a parent→school message may reach — a
// smaller school lacking a dedicated 'admin'/'principal' still has a recipient.
export const SCHOOL_STAFF_ROLES = [
  'admin',
  'school_admin',
  'principal',
  'deputy_principal',
  'org_admin',
  'owner',
];
