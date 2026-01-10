/**
 * Activities API Service
 *
 * Handles extra-curricular activities, participation, sessions, and house points.
 * All endpoints are authenticated via JWT - tenant context is derived from token.
 */

import { backendApi } from './backendApi';

// ============================================================================
// TYPES
// ============================================================================

export type ActivityType =
  | 'club'
  | 'sport'
  | 'academic'
  | 'arts'
  | 'community_service'
  | 'other';

export type ActivityStatus = 'active' | 'inactive' | 'completed' | 'cancelled';

export interface Activity {
  id: string;
  tenant_id: string;
  activity_name: string;
  activity_type: ActivityType;
  description?: string;
  coordinator_id?: string;
  max_participants?: number;
  start_date?: string;
  end_date?: string;
  meeting_schedule?: string;
  location?: string;
  requirements?: string;
  status: ActivityStatus;
  created_at: string;
  updated_at: string;
  coordinator?: { id: string; first_name: string; last_name: string };
  participant_count?: number;
}

export interface ActivityParticipant {
  id: string;
  tenant_id: string;
  activity_id: string;
  student_id: string;
  role: string;
  status: 'active' | 'inactive';
  joined_date: string;
  left_date?: string;
  created_at: string;
  updated_at: string;
  students?: { id: string; first_name: string; last_name: string };
}

export interface ActivitySession {
  id: string;
  tenant_id: string;
  activity_id: string;
  session_date: string;
  start_time?: string;
  end_time?: string;
  location?: string;
  notes?: string;
  status?: string;
  created_at: string;
  updated_at: string;
}

export interface House {
  id: string;
  tenant_id: string;
  name: string;
  color?: string;
  description?: string;
  head_id?: string;
  total_points?: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface HousePointsEntry {
  id: string;
  tenant_id: string;
  house_id: string;
  student_id?: string;
  points: number;
  reason: string;
  category?: string;
  awarded_by: string;
  created_at: string;
}

export interface ActivityStats {
  totalActivities: number;
  activeActivities: number;
  totalParticipants: number;
  totalSessions?: number;
}

// ============================================================================
// ACTIVITIES
// ============================================================================

type CreateActivityInput = Omit<
  Activity,
  'id' | 'tenant_id' | 'status' | 'created_at' | 'updated_at' | 'coordinator' | 'participant_count'
>;

/**
 * Fetch all activities with optional filters.
 */
export async function fetchActivities(
  type?: ActivityType,
  status?: ActivityStatus,
  search?: string
): Promise<Activity[]> {
  const { data } = await backendApi.get<Activity[]>('/activities', {
    params: { category: type, status, search },
  });
  return data;
}

/**
 * Fetch a single activity by ID.
 */
export async function fetchActivityById(id: string): Promise<Activity> {
  const { data } = await backendApi.get<Activity>(`/activities/${id}`);
  return data;
}

/**
 * Create a new activity.
 */
export async function createActivity(
  input: CreateActivityInput
): Promise<Activity> {
  const { data } = await backendApi.post<Activity>('/activities', input);
  return data;
}

/**
 * Update an activity.
 */
export async function updateActivity(
  id: string,
  input: Partial<CreateActivityInput>
): Promise<Activity> {
  const { data } = await backendApi.patch<Activity>(`/activities/${id}`, input);
  return data;
}

/**
 * Delete (deactivate) an activity.
 */
export async function deleteActivity(id: string): Promise<void> {
  await backendApi.delete(`/activities/${id}`);
}

// ============================================================================
// PARTICIPATION
// ============================================================================

/**
 * Enroll a student in an activity.
 */
export async function enrollStudent(
  activityId: string,
  studentId: string,
  role = 'member'
): Promise<ActivityParticipant> {
  const { data } = await backendApi.post<ActivityParticipant>(
    `/activities/${activityId}/participants`,
    { studentId, role }
  );
  return data;
}

/**
 * Unenroll a student from an activity.
 */
export async function unenrollStudent(participationId: string): Promise<void> {
  await backendApi.delete(`/activities/participation/${participationId}`);
}

/**
 * Fetch activity participants.
 */
export async function fetchActivityParticipants(
  activityId?: string,
  studentId?: string,
  status?: string
): Promise<ActivityParticipant[]> {
  const { data } = await backendApi.get<ActivityParticipant[]>(
    '/activities/participation',
    {
      params: { activityId, studentId, status },
    }
  );
  return data;
}

/**
 * Get student's activities.
 */
export async function getStudentActivities(
  studentId: string
): Promise<ActivityParticipant[]> {
  const { data } = await backendApi.get<ActivityParticipant[]>(
    `/activities/students/${studentId}/activities`
  );
  return data;
}

// ============================================================================
// SESSIONS
// ============================================================================

type CreateSessionInput = Omit<
  ActivitySession,
  'id' | 'tenant_id' | 'created_at' | 'updated_at'
>;

/**
 * Create an activity session.
 */
export async function createActivitySession(
  input: CreateSessionInput
): Promise<ActivitySession> {
  const { data } = await backendApi.post<ActivitySession>(
    `/activities/${input.activity_id}/sessions`,
    input
  );
  return data;
}

/**
 * Fetch activity sessions.
 */
export async function fetchActivitySessions(
  activityId?: string,
  fromDate?: string,
  toDate?: string,
  upcoming?: boolean
): Promise<ActivitySession[]> {
  const { data } = await backendApi.get<ActivitySession[]>(
    '/activities/sessions',
    {
      params: { activityId, fromDate, toDate, upcoming },
    }
  );
  return data;
}

/**
 * Update an activity session.
 */
export async function updateActivitySession(
  id: string,
  input: Partial<CreateSessionInput>
): Promise<ActivitySession> {
  const { data } = await backendApi.patch<ActivitySession>(
    `/activities/sessions/${id}`,
    input
  );
  return data;
}

/**
 * Cancel an activity session.
 */
export async function cancelActivitySession(
  id: string,
  reason: string
): Promise<ActivitySession> {
  const { data } = await backendApi.post<ActivitySession>(
    `/activities/sessions/${id}/cancel`,
    { reason }
  );
  return data;
}

/**
 * Record session attendance.
 */
export async function recordSessionAttendance(
  sessionId: string,
  attendees: Array<{ studentId: string; present: boolean }>
): Promise<void> {
  await backendApi.post(`/activities/sessions/${sessionId}/attendance`, {
    attendees,
  });
}

// ============================================================================
// HOUSES & POINTS
// ============================================================================

type CreateHouseInput = Omit<
  House,
  'id' | 'tenant_id' | 'total_points' | 'created_at' | 'updated_at'
>;

/**
 * Fetch all houses.
 */
export async function fetchHouses(): Promise<House[]> {
  const { data } = await backendApi.get<House[]>('/activities/houses');
  return data;
}

/**
 * Create a new house.
 */
export async function createHouse(input: CreateHouseInput): Promise<House> {
  const { data } = await backendApi.post<House>('/activities/houses', input);
  return data;
}

/**
 * Update a house.
 */
export async function updateHouse(
  id: string,
  input: Partial<CreateHouseInput>
): Promise<House> {
  const { data } = await backendApi.patch<House>(
    `/activities/houses/${id}`,
    input
  );
  return data;
}

/**
 * Assign a student to a house.
 */
export async function assignStudentToHouse(
  studentId: string,
  houseId: string,
  academicYearId: string
): Promise<void> {
  await backendApi.post('/activities/houses/assign', {
    studentId,
    houseId,
    academicYearId,
  });
}

/**
 * Award house points.
 */
export async function awardHousePoints(
  houseId: string,
  points: number,
  reason: string,
  studentId?: string,
  category?: string
): Promise<HousePointsEntry> {
  const { data } = await backendApi.post<HousePointsEntry>(
    `/activities/houses/${houseId}/points/award`,
    { points, reason, studentId, category }
  );
  return data;
}

/**
 * Deduct house points.
 */
export async function deductHousePoints(
  houseId: string,
  points: number,
  reason: string,
  studentId?: string,
  category?: string
): Promise<HousePointsEntry> {
  const { data } = await backendApi.post<HousePointsEntry>(
    `/activities/houses/${houseId}/points/deduct`,
    { points, reason, studentId, category }
  );
  return data;
}

/**
 * Get house leaderboard.
 */
export async function getHouseLeaderboard(
  academicYearId?: string
): Promise<House[]> {
  const { data } = await backendApi.get<House[]>(
    '/activities/houses/leaderboard',
    {
      params: academicYearId ? { academicYearId } : undefined,
    }
  );
  return data;
}

/**
 * Get house points history.
 */
export async function getHousePointsHistory(
  houseId: string
): Promise<HousePointsEntry[]> {
  const { data } = await backendApi.get<HousePointsEntry[]>(
    `/activities/houses/${houseId}/points/history`
  );
  return data;
}

// ============================================================================
// STATS
// ============================================================================

/**
 * Get activity statistics.
 */
export async function getActivityStats(): Promise<ActivityStats> {
  const { data } = await backendApi.get<ActivityStats>('/activities/stats');
  return data;
}

// ============================================================================
// ACTIVITY FEED
// ============================================================================

export interface ActivityFeedItem {
  id: string;
  tenant_id: string;
  user_id: string;
  action: string;
  entity_type: string;
  entity_id: string;
  details?: Record<string, unknown>;
  created_at: string;
}

/**
 * Fetch activity feed for the current user/tenant.
 */
export async function fetchActivityFeed(
  limit = 20,
  offset = 0
): Promise<ActivityFeedItem[]> {
  const { data } = await backendApi.get<ActivityFeedItem[]>('/analytics/activity-feed', {
    params: { limit, offset },
  });
  return data;
}

/**
 * Fetch activity feed for a teacher.
 */
export async function fetchTeacherActivityFeed(
  limit = 20,
  offset = 0
): Promise<ActivityFeedItem[]> {
  const { data } = await backendApi.get<ActivityFeedItem[]>('/teacher/activity-feed', {
    params: { limit, offset },
  });
  return data;
}

/**
 * Fetch activities by type (for filtering).
 */
export async function fetchActivitiesByType(
  type: ActivityType,
  limit = 20
): Promise<Activity[]> {
  const { data } = await backendApi.get<Activity[]>('/activities', {
    params: { category: type, limit },
  });
  return data;
}
