/**
 * Tests for lib/api/sports.ts
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';

const mockGet = vi.fn();
const mockPost = vi.fn();
const mockPatch = vi.fn();

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
    patch: (...args: unknown[]) => mockPatch(...args),
  },
}));

import {
  fetchSportsStats,
  fetchSportsTeams,
  createSportsTeam,
  fetchSportsEvents,
  createSportsEvent,
  updateEventResult,
} from '@/lib/api/sports';

describe('api/sports', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGet.mockResolvedValue({ data: [] });
    mockPost.mockResolvedValue({ data: { id: 'new' } });
    mockPatch.mockResolvedValue({ data: { id: 'updated' } });
  });

  // ---- Stats ----

  it('fetchSportsStats calls GET /activities/sports/stats', async () => {
    mockGet.mockResolvedValue({ data: { teams: 5, athletes: 120, upcomingEvents: 3, recentWins: 2 } });
    const result = await fetchSportsStats();
    expect(mockGet).toHaveBeenCalledWith('/activities/sports/stats');
    expect(result.teams).toBe(5);
    expect(result.athletes).toBe(120);
  });

  // ---- Teams ----

  it('fetchSportsTeams calls GET /activities/sports/teams', async () => {
    const teams = [{ id: 't1', name: 'Lions FC', sport: 'football', tenant_id: 'ten1' }];
    mockGet.mockResolvedValue({ data: teams });
    const result = await fetchSportsTeams();
    expect(mockGet).toHaveBeenCalledWith('/activities/sports/teams');
    expect(result[0].name).toBe('Lions FC');
  });

  it('createSportsTeam calls POST /activities/sports/teams', async () => {
    const team = { id: 't1', name: 'Eagles', sport: 'basketball', tenant_id: 'ten1' };
    mockPost.mockResolvedValue({ data: team });
    const result = await createSportsTeam({ name: 'Eagles', sport: 'basketball' });
    expect(mockPost).toHaveBeenCalledWith('/activities/sports/teams', expect.objectContaining({ name: 'Eagles', sport: 'basketball' }));
    expect(result.id).toBe('t1');
  });

  // ---- Events ----

  it('fetchSportsEvents calls GET /activities/sports/events with upcoming and limit params', async () => {
    const events = [{ id: 'ev1', team_id: 't1', event_type: 'match', event_date: '2026-05-01', tenant_id: 'ten1' }];
    mockGet.mockResolvedValue({ data: events });
    const result = await fetchSportsEvents(true, 10);
    expect(mockGet).toHaveBeenCalledWith('/activities/sports/events', {
      params: { upcoming: 'true', limit: 10 },
    });
    expect(result[0].id).toBe('ev1');
  });

  it('fetchSportsEvents uses defaults (upcoming=true, limit=15)', async () => {
    mockGet.mockResolvedValue({ data: [] });
    await fetchSportsEvents();
    expect(mockGet).toHaveBeenCalledWith('/activities/sports/events', {
      params: { upcoming: 'true', limit: 15 },
    });
  });

  it('createSportsEvent calls POST /activities/sports/events with mapped fields', async () => {
    const event = { id: 'ev1', team_id: 't1', event_type: 'match', event_date: '2026-05-01', tenant_id: 'ten1' };
    mockPost.mockResolvedValue({ data: event });
    const result = await createSportsEvent({
      teamId: 't1',
      eventType: 'match',
      opponent: 'Rivals FC',
      venue: 'Main Pitch',
      date: '2026-05-01',
    });
    expect(mockPost).toHaveBeenCalledWith('/activities/sports/events', expect.objectContaining({
      team_id: 't1',
      event_type: 'match',
      event_date: '2026-05-01',
    }));
    expect(result.id).toBe('ev1');
  });

  // ---- Event Results ----

  it('updateEventResult calls PATCH /activities/sports/events/:id with result', async () => {
    const event = { id: 'ev1', result: 'win', score_for: 3, score_against: 1 };
    mockPatch.mockResolvedValue({ data: event });
    const result = await updateEventResult('ev1', 'win', 3, 1);
    expect(mockPatch).toHaveBeenCalledWith('/activities/sports/events/ev1', {
      result: 'win',
      score_for: 3,
      score_against: 1,
    });
    expect(result.result).toBe('win');
    expect(result.score_for).toBe(3);
  });

  it('updateEventResult works without score params', async () => {
    const event = { id: 'ev1', result: 'draw' };
    mockPatch.mockResolvedValue({ data: event });
    await updateEventResult('ev1', 'draw');
    expect(mockPatch).toHaveBeenCalledWith('/activities/sports/events/ev1', {
      result: 'draw',
      score_for: undefined,
      score_against: undefined,
    });
  });
});
