/**
 * Parent Portal API - Dashboard & Profile
 *
 * Handles parent dashboard, profile, and notification preferences.
 */

import { backendApi } from '../backendApi';

// ============================================================================
// TYPES
// ============================================================================

export interface ParentChild {
  id: string;
  student_id: string;
  full_name?: string;
  admission_number?: string;
  class_name?: string;
  grade_level?: string;
}

export interface ChildGrade {
  id: string;
  subject_name?: string;
  marks_obtained?: number;
  letter_grade?: string;
  assessment_name?: string;
  assessment_date?: string;
}

export interface ChildAttendance {
  id: string;
  date: string;
  status: string;
  notes?: string;
}

export interface ChildFee {
  id: string;
  amount: number;
  description?: string;
  due_date?: string;
  status?: string;
}

// ============================================================================
// PARENT DASHBOARD
// ============================================================================

/**
 * Fetch parent's linked children
 */
export async function fetchParentChildren(parentId: string): Promise<ParentChild[]> {
  const { data } = await backendApi.get<ParentChild[]>(`/parents/${parentId}/children`);
  return data;
}

/**
 * Fetch child's grades
 */
export async function fetchChildGrades(studentId: string): Promise<ChildGrade[]> {
  const { data } = await backendApi.get<ChildGrade[]>(`/grades/student/${studentId}`);
  return data;
}

/**
 * Fetch child's attendance
 */
export async function fetchChildAttendance(studentId: string): Promise<ChildAttendance[]> {
  const { data } = await backendApi.get<ChildAttendance[]>(`/attendance/student/${studentId}`);
  return data;
}

/**
 * Fetch child's fees
 */
export async function fetchChildFees(studentId: string): Promise<ChildFee[]> {
  const { data } = await backendApi.get<ChildFee[]>(`/finance/students/${studentId}/fees`);
  return data;
}

/**
 * Fetch parent inbox messages.
 *
 * The backend has no dedicated inbox route ('inbox' would be captured as the
 * :id param). GET /communication/messages returns every message where the user
 * is sender OR recipient; the inbox split is client-side. We fetch once and
 * keep the messages not authored by this parent.
 */
export async function fetchParentMessages(parentId: string) {
  const { data } = await backendApi.get<
    Array<{ sender_id?: string }> | { data?: Array<{ sender_id?: string }> }
  >(`/communication/messages`, { params: { limit: 50 } });
  const rows = Array.isArray(data) ? data : (data?.data ?? []);
  return rows.filter((m) => m.sender_id !== parentId);
}

// ============================================================================
// PARENT PROFILE PAGE
// ============================================================================

export interface ParentProfileData {
  id: string;
  full_name: string | null;
  email: string | null;
  phone: string | null;
  avatar_url: string | null;
  role: string | null;
  tenant_id: string | null;
  school_id: string | null;
}

/**
 * Fetch parent profile data. Self-read: the backend derives the target user
 * from the JWT, so the canonical route is GET /users/me/profile (a parent can
 * only read their own profile). The `_userId` arg is kept for the existing call
 * shape but is no longer sent in the path.
 */
export async function fetchParentProfile(_userId: string): Promise<ParentProfileData | null> {
  const { data } = await backendApi.get<ParentProfileData | null>(`/users/me/profile`);
  return data;
}

export interface NotificationPreferences {
  id?: string;
  user_id: string;
  tenant_id: string;
  email_enabled: boolean;
  sms_enabled: boolean;
  whatsapp_enabled: boolean;
  marketing_enabled: boolean;
  photo_consent: boolean;
  data_sharing_consent: boolean;
}

/**
 * Fetch notification preferences. Self-read via GET /users/me/notification-preferences
 * (the backend resolves the caller from the JWT). The `_userId` arg is kept for
 * the existing call shape but is no longer sent in the path.
 */
export async function fetchNotificationPreferences(
  _userId: string
): Promise<NotificationPreferences | null> {
  const { data } = await backendApi.get<NotificationPreferences | null>(
    `/users/me/notification-preferences`
  );
  return data;
}

export interface UpdateProfileData {
  full_name: string;
  phone: string;
}

/**
 * Update parent profile
 */
export async function updateParentProfile(
  _userId: string,
  profileData: UpdateProfileData
): Promise<void> {
  // Self-update: the backend derives the target user from the JWT, so the
  // canonical route is PATCH /users/me/profile (the parent can only edit
  // their own profile).
  await backendApi.patch(`/users/me/profile`, profileData);
}

export interface UpdatePreferencesData {
  email_notifications: boolean;
  sms_notifications: boolean;
  whatsapp_notifications: boolean;
  marketing_emails: boolean;
  photo_consent: boolean;
  data_sharing_consent: boolean;
}

/**
 * Update/upsert notification preferences
 */
export async function updateNotificationPreferences(
  userId: string,
  _tenantId: string,
  prefs: UpdatePreferencesData
): Promise<void> {
  await backendApi.post(`/users/${userId}/notification-preferences`, prefs);
}

// ============================================================================
// PARENT GRADES PAGE
// ============================================================================

export interface TermItem {
  id: string;
  name: string;
  number: number;
  start_date: string | null;
  end_date: string | null;
  is_current: boolean;
}

/**
 * Fetch terms for tenant
 */
export async function fetchParentTerms(_tenantId?: string): Promise<TermItem[]> {
  const { data } = await backendApi.get<TermItem[]>('/academic/terms');
  return data;
}

export interface GradeWithDetails {
  id: string;
  marks_obtained: number;
  grade: string;
  remarks: string | null;
  assessments: {
    id: string;
    name: string;
    type: string;
    max_marks: number;
    due_date: string | null;
    is_published: boolean;
  } | null;
  subjects: {
    name: string;
    code: string;
  } | null;
}

/**
 * Fetch grades for a student and term (only published)
 */
export async function fetchParentGradesForTerm(
  studentId: string,
  termId: string
): Promise<GradeWithDetails[]> {
  // Canonical route: GET /grades/student/:studentId returns the enriched
  // shape (subjects + assessments{terms}); the parent view filters by term.
  const { data } = await backendApi.get<GradeWithDetails[]>(
    `/grades/student/${studentId}`,
    { params: { termId } }
  );
  return data;
}
