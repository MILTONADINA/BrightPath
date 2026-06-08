/**
 * Counseling API Service
 *
 * Handles student counseling sessions and records.
 * All endpoints are authenticated via JWT - tenant context is derived from token.
 */

import { backendApi } from './backendApi';

// ============================================
// Types
// ============================================

export interface CounselingSession {
  id: string;
  tenant_id: string;
  student_id: string;
  counselor_id: string;
  session_date: string;
  session_type: 'academic' | 'behavioral' | 'career' | 'personal' | 'crisis';
  duration_minutes: number;
  summary: string;
  notes?: string;
  recommendations?: string;
  follow_up_date?: string;
  is_confidential: boolean;
  status: 'scheduled' | 'completed' | 'cancelled' | 'no_show';
  created_at: string;
  updated_at: string;
}

export interface CounselingNote {
  id: string;
  session_id: string;
  note_type: 'observation' | 'intervention' | 'progress';
  content: string;
  created_at: string;
}

// ============================================
// Fetch Functions
// ============================================

export async function fetchCounselingSessions(filters?: {
  studentId?: string;
  counselorId?: string;
  sessionType?: CounselingSession['session_type'];
  status?: CounselingSession['status'];
  startDate?: string;
  endDate?: string;
}): Promise<CounselingSession[]> {
  const { data } = await backendApi.get<CounselingSession[]>('/counseling/sessions', {
    params: filters,
  });
  return data;
}

export async function fetchStudentCounselingHistory(
  studentId: string
): Promise<CounselingSession[]> {
  const { data } = await backendApi.get<CounselingSession[]>(
    `/counseling/students/${studentId}/history`
  );
  return data;
}

export async function fetchUpcomingSessions(
  counselorId: string
): Promise<CounselingSession[]> {
  const { data } = await backendApi.get<CounselingSession[]>(
    `/counseling/counselors/${counselorId}/upcoming`
  );
  return data;
}

// ============================================
// Mutation Functions
// ============================================

export async function createCounselingSession(
  input: Omit<CounselingSession, 'id' | 'created_at' | 'updated_at'>
): Promise<CounselingSession> {
  const { data } = await backendApi.post<CounselingSession>('/counseling/sessions', input);
  return data;
}

export async function updateCounselingSession(
  id: string,
  updates: Partial<CounselingSession>
): Promise<CounselingSession> {
  const { data } = await backendApi.patch<CounselingSession>(
    `/counseling/sessions/${id}`,
    updates
  );
  return data;
}

export async function completeSession(
  id: string,
  summary: string,
  recommendations?: string
): Promise<void> {
  await backendApi.post(`/counseling/sessions/${id}/complete`, {
    summary,
    recommendations,
  });
}

export async function cancelSession(id: string, reason?: string): Promise<void> {
  await backendApi.post(`/counseling/sessions/${id}/cancel`, { reason });
}

export async function addSessionNote(
  sessionId: string,
  note: {
    note_type: 'observation' | 'intervention' | 'progress';
    content: string;
  }
): Promise<CounselingNote> {
  const { data } = await backendApi.post<CounselingNote>(
    `/counseling/sessions/${sessionId}/notes`,
    note
  );
  return data;
}

export async function scheduleFollowUp(
  sessionId: string,
  followUpDate: string
): Promise<void> {
  await backendApi.post(`/counseling/sessions/${sessionId}/follow-up`, {
    followUpDate,
  });
}

export async function getCounselingStats(counselorId?: string): Promise<{
  totalSessions: number;
  completedSessions: number;
  byType: Record<string, number>;
  upcoming: number;
}> {
  const { data } = await backendApi.get<{
    totalSessions: number;
    completedSessions: number;
    byType: Record<string, number>;
    upcoming: number;
  }>('/counseling/statistics', { params: { counselorId } });
  return data;
}

// ============================================
// School-Based Counseling (for useCounseling.ts hook)
// ============================================

export interface SchoolCounselingSession {
  id: string;
  student_id: string;
  counselor_id: string | null;
  date: string;
  type: 'academic' | 'behavioral' | 'career' | 'personal' | 'other';
  status: 'scheduled' | 'completed' | 'cancelled' | 'no_show';
  notes?: string | null;
  student?: {
    first_name: string;
    last_name: string;
    admission_number: string;
  };
}

export async function fetchSchoolCounselingSessions(
  _schoolId?: string
): Promise<SchoolCounselingSession[]> {
  const { data } = await backendApi.get<SchoolCounselingSession[]>('/counseling/sessions');
  return data;
}

export async function createSchoolCounselingSession(
  session: {
    student_id: string;
    date: string;
    type: SchoolCounselingSession['type'];
    notes?: string;
    /** null until a counselor is assigned. */
    counselor_id?: string | null;
  },
  _schoolId?: string,
  _counselorId?: string
): Promise<SchoolCounselingSession> {
  const { data } = await backendApi.post<SchoolCounselingSession>(
    '/counseling/sessions',
    session
  );
  return data;
}

export async function updateSessionStatus(
  id: string,
  status: SchoolCounselingSession['status']
): Promise<void> {
  await backendApi.patch(`/counseling/sessions/${id}`, { status });
}

// ============================================
// Student Welfare Records
// ============================================

export interface WelfareRecord {
  id: string;
  student_id: string;
  category: 'mental_health' | 'family' | 'financial' | 'social' | 'health' | 'other';
  severity: 'low' | 'medium' | 'high' | 'critical';
  description: string;
  status: 'open' | 'monitoring' | 'resolved' | 'referred';
  reported_by?: string;
  reported_at: string;
  resolved_at?: string;
  resolved_by?: string;
  student?: {
    first_name: string;
    last_name: string;
    admission_number: string;
  };
}

export async function fetchWelfareRecords(_schoolId?: string): Promise<WelfareRecord[]> {
  const { data } = await backendApi.get<WelfareRecord[]>('/counseling/welfare-records');
  return data;
}

export async function createWelfareRecord(
  record: {
    student_id: string;
    category: WelfareRecord['category'];
    severity: WelfareRecord['severity'];
    description: string;
    reported_by?: string;
  },
  _schoolId?: string
): Promise<WelfareRecord> {
  const { data } = await backendApi.post<WelfareRecord>(
    '/counseling/welfare-records',
    record
  );
  return data;
}

export async function updateWelfareStatus(
  id: string,
  status: WelfareRecord['status'],
  _userId?: string
): Promise<void> {
  await backendApi.patch(`/counseling/welfare-records/${id}`, { status });
}
