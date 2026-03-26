/**
 * Parent Portal API Service
 *
 * Handles parent-facing operations for child monitoring.
 * All endpoints are authenticated via JWT - tenant context is derived from token.
 */

import { backendApi } from './backendApi';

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
 * Fetch parent messages
 */
export async function fetchParentMessages(parentId: string) {
  const { data } = await backendApi.get(`/communication/messages/inbox`, {
    params: { userId: parentId },
  });
  return data;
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
 * Fetch parent profile data by user ID
 */
export async function fetchParentProfile(userId: string): Promise<ParentProfileData | null> {
  const { data } = await backendApi.get<ParentProfileData | null>(`/users/${userId}/profile`);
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
 * Fetch notification preferences for a user
 */
export async function fetchNotificationPreferences(
  userId: string
): Promise<NotificationPreferences | null> {
  const { data } = await backendApi.get<NotificationPreferences | null>(
    `/users/${userId}/notification-preferences`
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
  userId: string,
  profileData: UpdateProfileData
): Promise<void> {
  await backendApi.patch(`/users/${userId}/profile`, profileData);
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
  const { data } = await backendApi.get<GradeWithDetails[]>(
    `/grades/student/${studentId}/detailed`,
    { params: { termId } }
  );
  return data;
}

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
  const { data } = await backendApi.get<ConsentRecordWithStudent[]>(
    `/parents/${parentId}/consent-records`
  );
  return data;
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
  const { data } = await backendApi.get<StudentClassInfo | null>(
    `/students/${studentId}/class-info`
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
  const { data } = await backendApi.get<PrincipalInfo | null>(
    `/organization/schools/${schoolId}/principal`
  );
  return data;
}

// ============================================================================
// CHILD FEES PAGE
// ============================================================================

export interface ChildFeeWithType {
  id: string;
  amount: number;
  due_date: string | null;
  status: string;
  description: string | null;
  fee_types?: { name: string; category: string } | null;
}

/**
 * Fetch fees for child
 */
export async function fetchChildFeesDetails(
  studentId: string,
  _tenantId?: string
): Promise<ChildFeeWithType[]> {
  const { data } = await backendApi.get<ChildFeeWithType[]>(
    `/finance/students/${studentId}/fees/detailed`
  );
  return data;
}

export interface ChildInvoice {
  id: string;
  invoice_number: string;
  total_amount: number;
  paid_amount: number;
  status: string;
  due_date: string | null;
  created_at: string;
  description: string | null;
  academic_years?: { name: string } | null;
  terms?: { name: string } | null;
}

/**
 * Fetch invoices for a child
 */
export async function fetchChildInvoices(
  studentId: string,
  _tenantId?: string
): Promise<ChildInvoice[]> {
  const { data } = await backendApi.get<ChildInvoice[]>(
    `/finance/students/${studentId}/invoices`
  );
  return data;
}

export interface ChildPayment {
  id: string;
  amount: number;
  payment_method: string | null;
  payment_reference: string | null;
  status: string;
  paid_at: string | null;
  created_at: string;
  invoices?: { invoice_number: string; description: string | null } | null;
}

/**
 * Fetch payments for a child (based on invoice IDs)
 */
export async function fetchChildPayments(
  _tenantId: string,
  invoiceIds: string[]
): Promise<ChildPayment[]> {
  if (invoiceIds.length === 0) return [];
  const { data } = await backendApi.get<ChildPayment[]>('/finance/payments/by-invoices', {
    params: { invoiceIds: invoiceIds.join(',') },
  });
  return data;
}

// ============================================================================
// PARENT HOME PAGE - Term Query
// ============================================================================

export interface CurrentTerm {
  id: string;
  name: string;
}

/**
 * Fetch current term
 */
export async function fetchCurrentTerm(_tenantId?: string): Promise<CurrentTerm | null> {
  const { data } = await backendApi.get<CurrentTerm | null>('/academic/terms/current');
  return data;
}

// ============================================================================
// CHILD ASSIGNMENTS PAGE
// ============================================================================

export interface LinkedChildWithProfile {
  id: string;
  full_name: string;
  admission_number?: string;
}

/**
 * Fetch parent's linked children (active status) for assignments page
 */
export async function fetchParentLinkedChildrenActive(
  parentId: string
): Promise<LinkedChildWithProfile[]> {
  const { data } = await backendApi.get<LinkedChildWithProfile[]>(
    `/parents/${parentId}/children/active`
  );
  return data;
}

// ============================================================================
// CHILD ATTENDANCE PAGE
// ============================================================================

export interface AttendanceRecordForMonth {
  id: string;
  date: string;
  status: string;
  check_in_time?: string;
  check_out_time?: string;
  notes?: string;
  recorded_by?: { full_name?: string };
}

/**
 * Fetch attendance records for a child for a specific month
 */
export async function fetchChildAttendanceForMonth(
  studentId: string,
  _tenantId: string,
  monthStart: string,
  monthEnd: string
): Promise<AttendanceRecordForMonth[]> {
  const { data } = await backendApi.get<AttendanceRecordForMonth[]>(
    `/attendance/student/${studentId}/records`,
    { params: { fromDate: monthStart, toDate: monthEnd } }
  );
  return data;
}

// ============================================================================
// PARENT FEES PAGE - Payment Receipts
// ============================================================================

export interface PaymentReceiptInfo {
  id: string;
  receipts?: { receipt_number: string; issued_at: string } | null;
}

/**
 * Fetch payment receipts for an invoice
 */
export async function fetchPaymentReceipts(invoiceId: string): Promise<PaymentReceiptInfo[]> {
  const { data } = await backendApi.get<PaymentReceiptInfo[]>(
    `/finance/invoices/${invoiceId}/receipts`
  );
  return data;
}

// ============================================================================
// PARENT GRADES PAGE - Report Card
// ============================================================================

/**
 * Generate report card via backend
 */
export async function generateReportCard(studentId: string, termId: string): Promise<string> {
  const { data } = await backendApi.post<{ url: string }>('/reports/report-card', {
    studentId,
    termId,
  });
  return data.url;
}

// ============================================================================
// STUDENT GRADES CARD (direct DB replacement helpers)
// ============================================================================

export interface StudentGradeSnapshot {
  name: string;
  score: number;
  grade: string;
  trend?: string;
}

export interface StudentGradesCardData {
  subjects: StudentGradeSnapshot[];
  overallAverage: number;
}

export async function fetchStudentGradesCard(studentId: string): Promise<StudentGradesCardData> {
  const { data } = await backendApi.get<StudentGradesCardData>(`/grades/student/${studentId}/card`);
  return data;
}

// ============================================================================
// STUDENT ATTENDANCE OVERVIEW (direct DB replacement)
// ============================================================================

export interface StudentAttendanceStats {
  present: number;
  absent: number;
  late: number;
  total: number;
  rate: number;
}

export async function fetchStudentAttendanceStats(studentId: string): Promise<StudentAttendanceStats> {
  const { data } = await backendApi.get<StudentAttendanceStats>(`/attendance/student/${studentId}/stats`);
  return data;
}

// ============================================================================
// FEE STATUS (direct DB replacement)
// ============================================================================

export interface StudentInvoice {
  id: string;
  invoice_number: string;
  total_amount: number;
  paid_amount: number;
  balance: number;
  status: string;
  due_date: string;
}

export interface StudentPayment {
  id: string;
  amount: number;
  payment_method: string;
  transaction_reference: string | null;
  payment_date: string;
  status: string;
}

export async function fetchStudentInvoices(studentId: string): Promise<StudentInvoice[]> {
  const { data } = await backendApi.get<StudentInvoice[]>(`/finance/students/${studentId}/invoices`);
  return data;
}

export async function fetchStudentPayments(studentId: string): Promise<StudentPayment[]> {
  const { data } = await backendApi.get<StudentPayment[]>(`/finance/students/${studentId}/payments`);
  return data;
}

// ============================================================================
// STUDENT PROGRESS (direct DB replacement)
// ============================================================================

export interface TermInfo {
  id: string;
  name: string;
}

export interface SubjectPerformance {
  subject: string;
  term1: number | null;
  term2: number | null;
  term3: number | null;
  average: number;
  grade: string;
  position: number;
}

export async function fetchStudentSubjectPerformance(studentId: string): Promise<SubjectPerformance[]> {
  const { data } = await backendApi.get<SubjectPerformance[]>(`/grades/student/${studentId}/subject-performance`);
  return data;
}
