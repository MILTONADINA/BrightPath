/**
 * Tests for lib/api/activities.ts
 *
 * Note: activities.ts imports from '@/lib/api/backendApi' (not backend-api-client)
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';

const KEYED = { headers: { 'Idempotency-Key': expect.any(String) } };
const mockGet = vi.fn();
const mockPost = vi.fn();
const mockPatch = vi.fn();
const mockDelete = vi.fn();

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
    patch: (...args: unknown[]) => mockPatch(...args),
    delete: (...args: unknown[]) => mockDelete(...args),
  },
}));

import {
  fetchActivities,
  fetchActivityById,
  createActivity,
  updateActivity,
  deleteActivity,
  enrollStudent,
  unenrollStudent,
  fetchActivityParticipants,
  getStudentActivities,
  createActivitySession,
  fetchActivitySessions,
  updateActivitySession,
  cancelActivitySession,
  recordSessionAttendance,
  fetchHouses,
  createHouse,
  updateHouse,
  assignStudentToHouse,
  awardHousePoints,
  deductHousePoints,
  getHouseLeaderboard,
  getHousePointsHistory,
  getActivityStats,
  fetchActivityFeed,
  fetchTeacherActivityFeed,
  fetchActivitiesByType,
} from '@/lib/api/activities';

describe('api/activities', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGet.mockResolvedValue({ data: [] });
    mockPost.mockResolvedValue({ data: { id: 'new' } });
    mockPatch.mockResolvedValue({ data: { id: 'updated' } });
    mockDelete.mockResolvedValue({});
  });

  // ---- Activities ----

  it('fetchActivities calls GET /activities', async () => {
    mockGet.mockResolvedValue({ data: [{ id: 'a1', activity_name: 'Chess Club' }] });
    const result = await fetchActivities();
    expect(mockGet).toHaveBeenCalledWith('/activities', expect.any(Object));
    expect(result).toHaveLength(1);
    expect(result[0].activity_name).toBe('Chess Club');
  });

  it('fetchActivities passes filters as params', async () => {
    mockGet.mockResolvedValue({ data: [] });
    await fetchActivities('sport', 'active', 'football');
    expect(mockGet).toHaveBeenCalledWith('/activities', {
      params: { category: 'sport', status: 'active', search: 'football', limit: 100 },
    });
  });

  it('fetchActivityById calls GET /activities/:id', async () => {
    mockGet.mockResolvedValue({ data: { id: 'a1', activity_name: 'Drama' } });
    const result = await fetchActivityById('a1');
    expect(mockGet).toHaveBeenCalledWith('/activities/a1');
    expect(result.id).toBe('a1');
  });

  it('createActivity calls POST /activities', async () => {
    mockPost.mockResolvedValue({ data: { id: 'new', activity_name: 'Art Club' } });
    const result = await createActivity({ activity_name: 'Art Club', activity_type: 'arts' } as never);
    expect(mockPost).toHaveBeenCalledWith('/activities', expect.any(Object));
    expect(result.activity_name).toBe('Art Club');
  });

  it('updateActivity calls PATCH /activities/:id', async () => {
    mockPatch.mockResolvedValue({ data: { id: 'a1', activity_name: 'Updated' } });
    const result = await updateActivity('a1', { activity_name: 'Updated' });
    expect(mockPatch).toHaveBeenCalledWith('/activities/a1', { activity_name: 'Updated' });
    expect(result.activity_name).toBe('Updated');
  });

  it('deleteActivity calls DELETE /activities/:id', async () => {
    await deleteActivity('a1');
    expect(mockDelete).toHaveBeenCalledWith('/activities/a1');
  });

  // ---- Participation ----

  it('enrollStudent calls POST /activities/:id/enroll', async () => {
    mockPost.mockResolvedValue({ data: { id: 'p1' } });
    await enrollStudent('a1', 's1', 'captain');
    expect(mockPost).toHaveBeenCalledWith('/activities/a1/enroll', { studentId: 's1', role: 'captain' });
  });

  it('enrollStudent uses default role member', async () => {
    mockPost.mockResolvedValue({ data: { id: 'p1' } });
    await enrollStudent('a1', 's1');
    expect(mockPost).toHaveBeenCalledWith('/activities/a1/enroll', { studentId: 's1', role: 'member' });
  });

  it('unenrollStudent calls DELETE /activities/participation/:id', async () => {
    await unenrollStudent('p1');
    expect(mockDelete).toHaveBeenCalledWith('/activities/participation/p1');
  });

  it('fetchActivityParticipants calls GET /activities/participation/list', async () => {
    mockGet.mockResolvedValue({ data: [{ id: 'p1' }] });
    const result = await fetchActivityParticipants('a1');
    expect(mockGet).toHaveBeenCalledWith('/activities/participation/list', expect.any(Object));
    expect(result).toHaveLength(1);
  });

  it('getStudentActivities calls GET /activities/students/:id', async () => {
    mockGet.mockResolvedValue({ data: [{ id: 'p1' }] });
    const result = await getStudentActivities('s1');
    expect(mockGet).toHaveBeenCalledWith('/activities/students/s1');
    expect(result).toHaveLength(1);
  });

  // ---- Sessions ----

  it('createActivitySession calls POST /activities/:id/sessions', async () => {
    mockPost.mockResolvedValue({ data: { id: 'ses1' } });
    const result = await createActivitySession({ activity_id: 'a1', session_date: '2026-01-01' } as never);
    expect(mockPost).toHaveBeenCalledWith('/activities/a1/sessions', expect.any(Object), KEYED);
    expect(result.id).toBe('ses1');
  });

  it('fetchActivitySessions calls GET /activities/sessions/list', async () => {
    mockGet.mockResolvedValue({ data: [{ id: 'ses1' }] });
    const result = await fetchActivitySessions('a1');
    expect(mockGet).toHaveBeenCalledWith('/activities/sessions/list', expect.any(Object));
    expect(result).toHaveLength(1);
  });

  it('fetchActivitySessions walks the keyset cursor and returns calendar order', async () => {
    mockGet
      .mockResolvedValueOnce({ data: { data: [{ id: 'b', session_date: '2026-02-01' }], meta: { hasMore: true, nextCursor: 'b' } } })
      .mockResolvedValueOnce({ data: { data: [{ id: 'c', session_date: '2026-01-01' }], meta: { hasMore: false, nextCursor: null } } });
    const result = await fetchActivitySessions('a1', undefined, undefined, true);
    expect(mockGet).toHaveBeenNthCalledWith(2, '/activities/sessions/list', {
      params: expect.objectContaining({ activityId: 'a1', upcoming: 'true', limit: 100, after: 'b' }),
    });
    expect(mockGet.mock.calls[0][1].params).not.toHaveProperty('after');
    expect(mockGet.mock.calls[0][1].params).not.toHaveProperty('page');
    expect(result.map((s) => s.id)).toEqual(['c', 'b']);
  });

  it('sends a fresh Idempotency-Key per logical session mutation', async () => {
    mockPost.mockResolvedValue({ data: { id: 'ses1' } });
    await cancelActivitySession('ses1', 'one');
    await cancelActivitySession('ses1', 'two');
    const keys = mockPost.mock.calls.map((call) => call[2].headers['Idempotency-Key']);
    expect(keys[0]).not.toBe(keys[1]);
    expect(keys[0]).toMatch(/^[A-Za-z0-9_-]{8,128}$/);
  });

  it('updateActivitySession calls PATCH /activities/sessions/:id', async () => {
    mockPatch.mockResolvedValue({ data: { id: 'ses1', notes: 'updated' } });
    const result = await updateActivitySession('ses1', { notes: 'updated' });
    expect(mockPatch).toHaveBeenCalledWith('/activities/sessions/ses1', { notes: 'updated' });
    expect(result.notes).toBe('updated');
  });

  it('cancelActivitySession calls POST /activities/sessions/:id/cancel', async () => {
    mockPost.mockResolvedValue({ data: { id: 'ses1' } });
    await cancelActivitySession('ses1', 'Weather issue');
    expect(mockPost).toHaveBeenCalledWith('/activities/sessions/ses1/cancel', { reason: 'Weather issue' }, KEYED);
  });

  it('recordSessionAttendance calls POST /activities/sessions/:id/attendance', async () => {
    mockPost.mockResolvedValue({});
    await recordSessionAttendance('ses1', [{ studentId: 's1', present: true }]);
    expect(mockPost).toHaveBeenCalledWith('/activities/sessions/ses1/attendance', {
      attendees: [{ studentId: 's1', present: true }],
    }, KEYED);
  });

  // ---- Houses ----

  it('fetchHouses calls the routed GET /activities/houses/list literal', async () => {
    mockGet.mockResolvedValue({ data: [{ id: 'h1', name: 'Red House' }] });
    const result = await fetchHouses();
    expect(mockGet).toHaveBeenCalledWith('/activities/houses/list');
    expect(result[0].name).toBe('Red House');
  });

  it('createHouse calls POST /activities/houses', async () => {
    mockPost.mockResolvedValue({ data: { id: 'h1', name: 'Blue House' } });
    const result = await createHouse({ name: 'Blue House', color: '#0000FF' });
    expect(mockPost).toHaveBeenCalledWith('/activities/houses', expect.any(Object));
    expect(result.name).toBe('Blue House');
  });

  it('updateHouse calls PATCH /activities/houses/:id', async () => {
    mockPatch.mockResolvedValue({ data: { id: 'h1', name: 'Green House' } });
    const result = await updateHouse('h1', { name: 'Green House' });
    expect(mockPatch).toHaveBeenCalledWith('/activities/houses/h1', { name: 'Green House' });
    expect(result.name).toBe('Green House');
  });

  it('assignStudentToHouse calls POST /activities/houses/assign', async () => {
    mockPost.mockResolvedValue({});
    await assignStudentToHouse('s1', 'h1', 'ay1');
    expect(mockPost).toHaveBeenCalledWith('/activities/houses/assign', {
      studentId: 's1',
      houseId: 'h1',
      academicYearId: 'ay1',
    });
  });

  it('awardHousePoints calls POST /activities/houses/:id/points', async () => {
    mockPost.mockResolvedValue({ data: { id: 'hp1', points: 10 } });
    const result = await awardHousePoints('h1', 10, 'Sports day');
    expect(mockPost).toHaveBeenCalledWith('/activities/houses/h1/points', expect.objectContaining({ points: 10 }));
    expect(result.points).toBe(10);
  });

  it('deductHousePoints calls POST /activities/houses/:id/deduct', async () => {
    mockPost.mockResolvedValue({ data: { id: 'hp2', points: 5 } });
    await deductHousePoints('h1', 5, 'Misconduct');
    expect(mockPost).toHaveBeenCalledWith('/activities/houses/h1/deduct', expect.objectContaining({ points: 5 }));
  });

  it('getHouseLeaderboard calls GET /activities/houses/leaderboard', async () => {
    mockGet.mockResolvedValue({ data: [{ id: 'h1', total_points: 100 }] });
    const result = await getHouseLeaderboard();
    expect(mockGet).toHaveBeenCalledWith('/activities/houses/leaderboard', expect.any(Object));
    expect(result[0].total_points).toBe(100);
  });

  it('getHousePointsHistory calls GET /activities/houses/:id/points-history', async () => {
    mockGet.mockResolvedValue({ data: [{ id: 'hp1', points: 5 }] });
    const result = await getHousePointsHistory('h1');
    expect(mockGet).toHaveBeenCalledWith('/activities/houses/h1/points-history');
    expect(result).toHaveLength(1);
  });

  // ---- Stats ----

  it('getActivityStats calls the routed GET /activities/stats/overview literal', async () => {
    mockGet.mockResolvedValue({ data: { totalActivities: 10, activeActivities: 8, totalParticipants: 200 } });
    const result = await getActivityStats();
    expect(mockGet).toHaveBeenCalledWith('/activities/stats/overview');
    expect(result.totalActivities).toBe(10);
  });

  // ---- Activity Feed ----

  it('fetchActivityFeed calls GET /analytics/activity-feed', async () => {
    mockGet.mockResolvedValue({ data: [{ id: 'f1', action: 'login' }] });
    const result = await fetchActivityFeed(10, 0);
    expect(mockGet).toHaveBeenCalledWith('/analytics/activity-feed', expect.any(Object));
    expect(result).toHaveLength(1);
  });

  it('fetchTeacherActivityFeed calls GET /teacher/activity-feed', async () => {
    mockGet.mockResolvedValue({ data: [{ id: 'f2', action: 'graded' }] });
    const result = await fetchTeacherActivityFeed();
    expect(mockGet).toHaveBeenCalledWith('/teacher/activity-feed', expect.any(Object));
    expect(result[0].action).toBe('graded');
  });

  it('fetchActivitiesByType reads the activity feed and filters by action', async () => {
    mockGet.mockResolvedValue({
      data: [
        { id: 'a1', action: 'sport' },
        { id: 'a2', action: 'login' },
      ],
    });
    const result = await fetchActivitiesByType('sport', 10);
    expect(mockGet).toHaveBeenCalledWith('/analytics/activity-feed', expect.any(Object));
    expect(result).toHaveLength(1);
    expect(result[0].action).toBe('sport');
  });

  it('fetchActivitiesByType returns the full feed for "all"', async () => {
    mockGet.mockResolvedValue({
      data: [{ id: 'a1', action: 'sport' }, { id: 'a2', action: 'login' }],
    });
    const result = await fetchActivitiesByType('all', 10);
    expect(result).toHaveLength(2);
  });
});
