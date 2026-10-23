/**
 * Activities API - Types, Activities CRUD, Participation & Sessions
 */

import { backendApi } from '../backendApi';
import { fetchAllRows } from '../pagination';
import { runKeyedActivityMutation } from './idempotency';
import { sortSessionsByDate } from './session-order';
import { sortRows } from '../row-order';

// ============================================================================
// TYPES
// ============================================================================

export type ActivityType = 'club' | 'sport' | 'academic' | 'arts' | 'community_service' | 'other';
export type ActivityStatus = 'active' | 'inactive' | 'completed' | 'cancelled';

export interface Activity {
  id: string; tenant_id: string; activity_name: string; activity_type: ActivityType;
  description?: string; coordinator_id?: string; max_participants?: number;
  start_date?: string; end_date?: string; meeting_schedule?: string; location?: string;
  requirements?: string; status: ActivityStatus; created_at: string; updated_at: string;
  coordinator?: { id: string; first_name: string; last_name: string }; participant_count?: number;
}

export interface ActivityParticipant {
  id: string; tenant_id: string; activity_id: string; student_id: string; role: string;
  status: 'active' | 'inactive'; joined_date: string; left_date?: string;
  created_at: string; updated_at: string;
  students?: { id: string; first_name: string; last_name: string };
}

export interface ActivitySession {
  id: string; tenant_id: string; activity_id: string; session_date: string;
  start_time?: string; end_time?: string; location?: string; notes?: string; status?: string;
  created_at: string; updated_at: string;
}

export interface ActivityStats { totalActivities: number; activeActivities: number; totalParticipants: number; totalSessions?: number; }

// ============================================================================
// ACTIVITIES
// ============================================================================

type CreateActivityInput = Omit<Activity, 'id' | 'tenant_id' | 'status' | 'created_at' | 'updated_at' | 'coordinator' | 'participant_count'>;

export async function fetchActivities(type?: ActivityType, status?: ActivityStatus, search?: string): Promise<Activity[]> {
  // /activities is a keyset page ({ data, meta }) ordered by id; read every page
  // and show the list alphabetically.
  const rows = await fetchAllRows<Activity>(
    (after) => backendApi.get('/activities', {
      params: { category: type, status, search, limit: 100, ...(after ? { after } : {}) },
    }),
    { resource: 'Activities', maxRows: 10_000 },
  );
  return sortRows(rows, (row) => row.activity_name);
}

export async function fetchActivityById(id: string): Promise<Activity> {
  const { data } = await backendApi.get<Activity>(`/activities/${id}`);
  return data;
}

export async function createActivity(input: CreateActivityInput): Promise<Activity> {
  const { data } = await backendApi.post<Activity>('/activities', input);
  return data;
}

export async function updateActivity(id: string, input: Partial<CreateActivityInput>): Promise<Activity> {
  const { data } = await backendApi.patch<Activity>(`/activities/${id}`, input);
  return data;
}

export async function deleteActivity(id: string): Promise<void> {
  await backendApi.delete(`/activities/${id}`);
}

// ============================================================================
// PARTICIPATION
// ============================================================================

export async function enrollStudent(activityId: string, studentId: string, role = 'member'): Promise<ActivityParticipant> {
  const { data } = await backendApi.post<ActivityParticipant>(`/activities/${activityId}/enroll`, { studentId, role });
  return data;
}

export async function unenrollStudent(participationId: string): Promise<void> {
  await backendApi.delete(`/activities/participation/${participationId}`);
}

export async function fetchActivityParticipants(activityId?: string, studentId?: string, status?: string): Promise<ActivityParticipant[]> {
  const rows = await fetchAllRows<ActivityParticipant>(
    (after) => backendApi.get('/activities/participation/list', {
      params: { activityId, studentId, status, limit: 100, ...(after ? { after } : {}) },
    }),
    { resource: 'Activity participation', maxRows: 10_000 },
  );
  return sortRows(rows, (row) => row.joined_date, 'desc');
}

export async function getStudentActivities(studentId: string): Promise<ActivityParticipant[]> {
  const { data } = await backendApi.get<ActivityParticipant[]>(`/activities/students/${studentId}`);
  return data;
}

// ============================================================================
// SESSIONS
// ============================================================================

type CreateSessionInput = Omit<ActivitySession, 'id' | 'tenant_id' | 'created_at' | 'updated_at'>;

export async function createActivitySession(input: CreateSessionInput): Promise<ActivitySession> {
  const route = `/activities/${input.activity_id}/sessions`;
  const { data } = await runKeyedActivityMutation(route, input, (config) => backendApi.post<ActivitySession>(route, input, config));
  return data;
}

export async function fetchActivitySessions(activityId?: string, fromDate?: string, toDate?: string, upcoming?: boolean): Promise<ActivitySession[]> {
  // The list route is /activities/sessions/list ('/activities/sessions' is not
  // a registered GET — it would 404). Matches useActivitySessions' hook path.
  // Keyset-paged by id (LIVE_KEYSET); the calendar order is applied here.
  const rows = await fetchAllRows<ActivitySession>(
    (after) => backendApi.get('/activities/sessions/list', {
      params: { activityId, fromDate, toDate, ...(upcoming ? { upcoming: 'true' } : {}), limit: 100, ...(after ? { after } : {}) },
    }),
    { resource: 'Activity sessions', maxRows: 10_000 },
  );
  return sortSessionsByDate(rows);
}

export async function updateActivitySession(id: string, input: Partial<CreateSessionInput>): Promise<ActivitySession> {
  const { data } = await backendApi.patch<ActivitySession>(`/activities/sessions/${id}`, input);
  return data;
}

export async function cancelActivitySession(id: string, reason: string): Promise<ActivitySession> {
  const route = `/activities/sessions/${id}/cancel`;
  const { data } = await runKeyedActivityMutation(route, { reason }, (config) => backendApi.post<ActivitySession>(route, { reason }, config));
  return data;
}

export async function recordSessionAttendance(sessionId: string, attendees: Array<{ studentId: string; present: boolean }>): Promise<void> {
  const route = `/activities/sessions/${sessionId}/attendance`;
  await runKeyedActivityMutation(route, { attendees }, (config) => backendApi.post(route, { attendees }, config));
}

// ============================================================================
// STATS
// ============================================================================

export async function getActivityStats(): Promise<ActivityStats> {
  const { data } = await backendApi.get<ActivityStats>('/activities/stats/overview');
  return data;
}
