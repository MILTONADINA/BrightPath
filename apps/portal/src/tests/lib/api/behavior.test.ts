/**
 * Tests for lib/api/behavior.ts
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';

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
  createHouse,
  fetchHouses,
  awardHousePoints,
  getHousePointsLeaderboard,
  createBehaviorIncident,
  updateIncidentStatus,
  fetchBehaviorIncidents,
  createDisciplineAction,
  completeDisciplineAction,
  getStudentBehaviorSummary,
} from '@/lib/api/behavior';

describe('api/behavior', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGet.mockResolvedValue({ data: [] });
    mockPost.mockResolvedValue({ data: {} });
    mockPatch.mockResolvedValue({ data: {} });
  });

  // ---- House System ----

  it('createHouse calls POST /activities/houses without a client organization_id', async () => {
    mockPost.mockResolvedValue({ data: { id: 'h1', name: 'Phoenix', points_total: 0 } });
    const result = await createHouse({
      name: 'Phoenix',
      color: 'red',
      house_master_id: 'staff-1',
    });
    // organization_id is derived server-side from the JWT tenant; the client
    // must never send it (the backend DTO rejects un-whitelisted fields).
    expect(mockPost).toHaveBeenCalledWith(
      '/activities/houses',
      expect.objectContaining({ name: 'Phoenix', house_master_id: 'staff-1' })
    );
    const [, body] = mockPost.mock.calls[0];
    expect(body).not.toHaveProperty('organization_id');
    expect(result.name).toBe('Phoenix');
  });

  it('fetchHouses calls GET /activities/houses/list', async () => {
    mockGet.mockResolvedValue({ data: [{ id: 'h1' }, { id: 'h2' }] });
    const result = await fetchHouses('org-1');
    expect(mockGet).toHaveBeenCalledWith('/activities/houses/list', {
      params: { organization_id: 'org-1' },
    });
    expect(result).toHaveLength(2);
  });

  it('fetchHouses forwards the organization scope', async () => {
    mockGet.mockResolvedValue({ data: [] });
    await fetchHouses('org1');
    expect(mockGet).toHaveBeenCalledWith('/activities/houses/list', {
      params: { organization_id: 'org1' },
    });
  });

  it('awardHousePoints calls POST /activities/houses/:houseId/points', async () => {
    mockPost.mockResolvedValue({
      data: { id: 'hp1', house_id: 'h1', points: 10, reason: 'Won match' },
    });
    const result = await awardHousePoints({
      house_id: 'h1',
      points: 10,
      reason: 'Won match',
      category: 'sports',
      awarded_by: 'teacher1',
    });
    // house_id goes in the path; body carries camelCased studentId + points/reason/category.
    expect(mockPost).toHaveBeenCalledWith(
      '/activities/houses/h1/points',
      expect.objectContaining({
        points: 10,
        reason: 'Won match',
        category: 'sports',
      })
    );
    expect(result.points).toBe(10);
  });

  it('awardHousePoints routes negative points to the deduct endpoint with the magnitude', async () => {
    mockPost.mockResolvedValue({
      data: { id: 'hp2', house_id: 'h1', points: 5, reason: 'Late' },
    });
    await awardHousePoints({
      house_id: 'h1',
      points: -5,
      reason: 'Late',
      category: 'conduct',
      awarded_by: 'teacher1',
    });
    // Backend deduct DTO is @Min(1), so the sign is stripped and the deduct
    // route is used instead of /points.
    expect(mockPost).toHaveBeenCalledWith(
      '/activities/houses/h1/deduct',
      expect.objectContaining({ points: 5, reason: 'Late', category: 'conduct' })
    );
  });

  it('awardHousePoints rejects a zero-point entry before hitting the backend', async () => {
    mockPost.mockClear();
    await expect(
      awardHousePoints({
        house_id: 'h1',
        points: 0,
        reason: 'Nothing',
        category: 'academic',
        awarded_by: 'teacher1',
      })
    ).rejects.toThrow('non-zero');
    expect(mockPost).not.toHaveBeenCalled();
  });

  it('getHousePointsLeaderboard calls GET /activities/houses/leaderboard', async () => {
    mockGet.mockResolvedValue({
      data: [{ house: { id: 'h1', name: 'Red' }, totalPoints: 120 }],
    });
    const result = await getHousePointsLeaderboard();
    expect(mockGet).toHaveBeenCalledWith('/activities/houses/leaderboard', {
      params: undefined,
    });
    expect(result[0]).toMatchObject({ house: { id: 'h1' }, totalPoints: 120 });
  });

  // ---- Behavior Incidents ----

  it('createBehaviorIncident calls POST /disciplinary/incidents', async () => {
    mockPost.mockResolvedValue({
      data: { id: 'inc1', student_id: 's1', incident_type: 'misconduct', severity: 'minor' },
    });
    const result = await createBehaviorIncident({
      student_id: 's1',
      incident_type: 'misconduct',
      severity: 'minor',
      incident_date: '2026-01-10',
      description: 'Talking in class',
    });
    expect(mockPost).toHaveBeenCalledWith(
      '/disciplinary/incidents',
      expect.objectContaining({ student_id: 's1', incident_type: 'misconduct' })
    );
    // reported_by is derived server-side from the JWT; the client must never
    // send it (the CreateIncidentDto rejects un-whitelisted fields).
    const [, body] = mockPost.mock.calls[0];
    expect(body).not.toHaveProperty('reported_by');
    expect(result.id).toBe('inc1');
  });

  it('updateIncidentStatus calls PATCH /disciplinary/incidents/:id', async () => {
    mockPatch.mockResolvedValue({ data: { id: 'inc1', status: 'resolved' } });
    const result = await updateIncidentStatus('inc1', 'resolved');
    expect(mockPatch).toHaveBeenCalledWith('/disciplinary/incidents/inc1', {
      status: 'resolved',
    });
    expect(result.status).toBe('resolved');
  });

  it('fetchBehaviorIncidents calls GET /disciplinary/incidents with params', async () => {
    mockGet.mockResolvedValue({ data: [{ id: 'inc1' }] });
    const result = await fetchBehaviorIncidents({ studentId: 's1', status: 'reported' });
    expect(mockGet).toHaveBeenCalledWith('/disciplinary/incidents', {
      params: { studentId: 's1', status: 'reported' },
    });
    expect(result).toHaveLength(1);
  });

  // ---- Discipline Actions ----

  it('createDisciplineAction calls POST /disciplinary/actions', async () => {
    mockPost.mockResolvedValue({
      data: { id: 'da1', incident_id: 'inc1', action_type: 'detention' },
    });
    const result = await createDisciplineAction({
      incident_id: 'inc1',
      action_type: 'detention',
      action_date: '2026-01-11',
    });
    expect(mockPost).toHaveBeenCalledWith(
      '/disciplinary/actions',
      expect.objectContaining({ incident_id: 'inc1', action_type: 'detention' })
    );
    expect(result.id).toBe('da1');
  });

  it('completeDisciplineAction calls POST /disciplinary/actions/:id/complete', async () => {
    mockPost.mockResolvedValue({ data: {} });
    await completeDisciplineAction('da1', 'Student completed detention');
    expect(mockPost).toHaveBeenCalledWith('/disciplinary/actions/da1/complete', {
      notes: 'Student completed detention',
    });
  });

  it('getStudentBehaviorSummary calls GET /disciplinary/students/:id/summary', async () => {
    mockGet.mockResolvedValue({
      data: { total: 3, minor: 2, moderate: 1, major: 0, severe: 0, resolved: 2, pending: 1 },
    });
    const result = await getStudentBehaviorSummary('s1');
    expect(mockGet).toHaveBeenCalledWith('/disciplinary/students/s1/summary');
    expect(result.total).toBe(3);
    expect(result.resolved).toBe(2);
  });
});
