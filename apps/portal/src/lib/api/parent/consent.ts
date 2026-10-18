/**
 * Parent Portal API - Consent & Messages
 *
 * Handles parental consent, linked students, and messaging.
 */

import { backendApi } from '../backendApi';
import { fetchAllRows } from '../pagination';

// ============================================================================
// PARENTAL CONSENT PAGE
// ============================================================================

export interface ConsentRequest {
  id: string;
  consent_type: string;
  title: string;
  description: string | null;
  is_required: boolean;
  status: string;
  responded_at: string | null;
}

/**
 * Fetch parental consent requests
 */
export async function fetchParentalConsents(
  parentId: string,
  _tenantId?: string
): Promise<ConsentRequest[]> {
  const { data } = await backendApi.get<ConsentRequest[]>(`/parents/${parentId}/consents`);
  return data;
}

/**
 * Update consent response
 */
export async function updateConsentResponse(
  consentId: string,
  response: 'approved' | 'denied'
): Promise<void> {
  await backendApi.post(`/parents/consents/${consentId}/respond`, { response });
}

export interface LinkedStudent {
  id: string;
  first_name: string;
  last_name: string;
}

/**
 * Fetch parent's linked students
 */
export async function fetchParentLinkedStudents(parentId: string): Promise<LinkedStudent[]> {
  const { data } = await backendApi.get<LinkedStudent[]>(`/parents/${parentId}/linked-students`);
  return data;
}

export interface ConsentRecordWithStudent {
  id: string;
  student_id: string;
  parent_id: string;
  consent_type: string;
  granted: boolean;
  granted_at?: string;
  revoked_at?: string;
  ip_address?: string;
  document_version: string;
  student?: { first_name: string; last_name: string };
}

/**
 * Fetch consent records for parent
 */
export async function fetchConsentRecords(
  parentId: string
): Promise<ConsentRecordWithStudent[]> {
  return fetchAllRows<ConsentRecordWithStudent>((after) => backendApi.get(
    `/parents/${parentId}/consent-record-pages`,
    { params: { limit: 100, after } },
  ), { resource: 'Parental consent record' });
}

export async function grantConsentsBatch(
  parentId: string,
  decisions: Array<{ studentId: string; consentType: string; granted: boolean }>,
): Promise<void> {
  await backendApi.post(`/parents/${parentId}/consents/grant-batch`, { decisions });
}

/**
 * Grant/revoke consent
 */
export async function grantConsent(
  parentId: string,
  _tenantId: string,
  studentId: string,
  consentType: string,
  granted: boolean
): Promise<void> {
  await backendApi.post(`/parents/${parentId}/consents/grant`, {
    studentId,
    consentType,
    granted,
  });
}

// ============================================================================
// PARENT MESSAGES PAGE
// ============================================================================

export interface StudentClassInfo {
  classTeacher: { id: string; name: string; email: string } | null;
  subjectTeachers: Array<{ id: string; name: string; email: string; subject: string }>;
  className: string;
}

/**
 * Fetch student class info with teachers
 */
export async function fetchStudentClassInfo(
  studentId: string,
  _schoolId?: string
): Promise<StudentClassInfo | null> {
  // R62-04: real route is /parents/student/:id/class-info (ParentChildGuard-scoped);
  // /students/:id/class-info never existed so every parent-messaging Send failed.
  const { data } = await backendApi.get<StudentClassInfo | null>(
    `/parents/student/${studentId}/class-info`
  );
  return data;
}

export interface PrincipalInfo {
  id: string;
  name: string;
  email: string;
}

/**
 * Fetch principal for school
 */
export async function fetchPrincipal(schoolId: string): Promise<PrincipalInfo | null> {
  // R62-04: real route is /parents/school/:id/principal; the /organization/* path
  // was never registered.
  const { data } = await backendApi.get<PrincipalInfo | null>(
    `/parents/school/${schoolId}/principal`
  );
  return data;
}
