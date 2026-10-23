/**
 * Activities API - Houses, Points & Activity Feed
 */

import { backendApi } from '../backendApi';

// ============================================================================
// HOUSES & POINTS
// ============================================================================

export interface House {
  id: string; tenant_id: string; organization_id: string; name: string; color?: string; motto?: string;
  house_master_id?: string; points_total?: number; created_at: string; updated_at: string;
}

export interface HousePointsEntry {
  id: string; tenant_id: string; house_id: string; student_id?: string;
  points: number; reason: string; category?: string; awarded_by: string; created_at: string;
}

// organization_id is derived server-side from the JWT tenant — never sent by
// the client (it is a NOT-NULL FK). The houses FK is house_master_id (→staff).
type CreateHouseInput = Omit<
  House,
  'id' | 'tenant_id' | 'organization_id' | 'points_total' | 'created_at' | 'updated_at'
>;

export async function fetchHouses(): Promise<House[]> {
  const { data } = await backendApi.get<House[]>('/activities/houses/list');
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
  const { data } = await backendApi.post<HousePointsEntry>(`/activities/houses/${houseId}/points`, { points, reason, studentId, category });
  return data;
}

export async function deductHousePoints(houseId: string, points: number, reason: string, studentId?: string, category?: string): Promise<HousePointsEntry> {
  const { data } = await backendApi.post<HousePointsEntry>(`/activities/houses/${houseId}/deduct`, { points, reason, studentId, category });
  return data;
}

export async function getHouseLeaderboard(academicYearId?: string): Promise<House[]> {
  const { data } = await backendApi.get<House[]>('/activities/houses/leaderboard', { params: academicYearId ? { academicYearId } : undefined });
  return data;
}

export async function getHousePointsHistory(houseId: string): Promise<HousePointsEntry[]> {
  const { data } = await backendApi.get<HousePointsEntry[]>(`/activities/houses/${houseId}/points-history`);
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

// First page only: the analytics feed is keyset paged (`after`), it has no offset.
export async function fetchActivityFeed(limit = 20): Promise<ActivityFeedItem[]> {
  try {
    const { data } = await backendApi.get<ActivityFeedItem[] | { data: ActivityFeedItem[] }>(
      '/analytics/activity-feed',
      { params: { limit } },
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
