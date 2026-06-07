/**
 * Activities API - Houses, Points & Activity Feed
 */

import { backendApi } from '../backendApi';

// ============================================================================
// HOUSES & POINTS
// ============================================================================

export interface House {
  id: string; tenant_id: string; name: string; color?: string; description?: string;
  head_id?: string; total_points?: number; is_active: boolean; created_at: string; updated_at: string;
}

export interface HousePointsEntry {
  id: string; tenant_id: string; house_id: string; student_id?: string;
  points: number; reason: string; category?: string; awarded_by: string; created_at: string;
}

type CreateHouseInput = Omit<House, 'id' | 'tenant_id' | 'total_points' | 'created_at' | 'updated_at'>;

export async function fetchHouses(): Promise<House[]> {
  const { data } = await backendApi.get<House[]>('/activities/houses');
  return data;
}

export async function createHouse(input: CreateHouseInput): Promise<House> {
  const { data } = await backendApi.post<House>('/activities/houses', input);
  return data;
}

export async function updateHouse(id: string, input: Partial<CreateHouseInput>): Promise<House> {
  const { data } = await backendApi.patch<House>(`/activities/houses/${id}`, input);
  return data;
}

export async function assignStudentToHouse(studentId: string, houseId: string, academicYearId: string): Promise<void> {
  await backendApi.post('/activities/houses/assign', { studentId, houseId, academicYearId });
}

export async function awardHousePoints(houseId: string, points: number, reason: string, studentId?: string, category?: string): Promise<HousePointsEntry> {
  const { data } = await backendApi.post<HousePointsEntry>(`/activities/houses/${houseId}/points/award`, { points, reason, studentId, category });
  return data;
}

export async function deductHousePoints(houseId: string, points: number, reason: string, studentId?: string, category?: string): Promise<HousePointsEntry> {
  const { data } = await backendApi.post<HousePointsEntry>(`/activities/houses/${houseId}/points/deduct`, { points, reason, studentId, category });
  return data;
}

export async function getHouseLeaderboard(academicYearId?: string): Promise<House[]> {
  const { data } = await backendApi.get<House[]>('/activities/houses/leaderboard', { params: academicYearId ? { academicYearId } : undefined });
  return data;
}

export async function getHousePointsHistory(houseId: string): Promise<HousePointsEntry[]> {
  const { data } = await backendApi.get<HousePointsEntry[]>(`/activities/houses/${houseId}/points/history`);
  return data;
}

// ============================================================================
// ACTIVITY FEED
// ============================================================================

export interface ActivityFeedItem {
  id: string; tenant_id: string; user_id: string; action: string;
  entity_type: string; entity_id: string; details?: Record<string, unknown>; created_at: string;
}

// NOTE: there is no system-wide audit-style activity-feed endpoint on the
// backend yet. These resolve to an empty feed (graceful) instead of 404-ing.
function unwrapList<T>(payload: unknown): T[] {
  if (Array.isArray(payload)) return payload as T[];
  const data = (payload as { data?: unknown })?.data;
  return Array.isArray(data) ? (data as T[]) : [];
}

export async function fetchActivityFeed(limit = 20, offset = 0): Promise<ActivityFeedItem[]> {
  try {
    const { data } = await backendApi.get<ActivityFeedItem[] | { data: ActivityFeedItem[] }>(
      '/analytics/activity-feed',
      { params: { limit, offset } },
    );
    return unwrapList<ActivityFeedItem>(data);
  } catch {
    return [];
  }
}

export async function fetchTeacherActivityFeed(limit = 20, offset = 0): Promise<ActivityFeedItem[]> {
  try {
    const { data } = await backendApi.get<ActivityFeedItem[] | { data: ActivityFeedItem[] }>(
      '/teacher/activity-feed',
      { params: { limit, offset } },
    );
    return unwrapList<ActivityFeedItem>(data);
  } catch {
    return [];
  }
}

// The activity-feed filter operates over audit-style feed items (same missing
// backend endpoint as fetchActivityFeed). Fetch the feed and filter client-side
// by action so the consumer always receives ActivityFeedItem[] (not the
// unrelated extra-curricular Activity shape).
export async function fetchActivitiesByType(type: string, limit = 20): Promise<ActivityFeedItem[]> {
  const feed = await fetchActivityFeed(limit);
  if (!type || type === 'all') return feed;
  return feed.filter((item) => item.action === type);
}
