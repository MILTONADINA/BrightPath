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
    const result = await fetchSportsStats('tenant-uuid');
    expect(mockGet).toHaveBeenCalledWith('/activities/sports/stats');
    expect(result.teams).toBe(5);
    expect(result.athletes).toBe(120);
  });

  // ---- Teams ----

  it('fetchSportsTeams calls GET /activities/sports/teams', async () => {
    const teams = [{ id: 't1', name: 'Lions FC', sport: 'football', tenant_id: 'ten1' }];
    mockGet.mockResolvedValue({ data: teams });
    const result = await fetchSportsTeams('tenant-uuid');
    expect(mockGet).toHaveBeenCalledWith('/activities/sports/teams');
    expect(result[0].name).toBe('Lions FC');
  });

  it('createSportsTeam calls POST /activities/sports/teams with season and intent id', async () => {
    const team = { id: 't1', name: 'Eagles', sport: 'basketball', tenant_id: 'ten1' };
    mockPost.mockResolvedValue({ data: team });
    const result = await createSportsTeam({ name: 'Eagles', sport: 'basketball', season: '2027', intent_id: 'intent-1' });
    expect(mockPost).toHaveBeenCalledWith(
      '/activities/sports/teams',
      expect.objectContaining({ name: 'Eagles', sport: 'basketball', season: '2027', intent_id: 'intent-1' })
    );
    expect(result.id).toBe('t1');
  });

  // ---- Events ----

  it('fetchSportsEvents calls GET /activities/sports/events with upcoming and limit params', async () => {
    const events = [{ id: 'ev1', team_id: 't1', event_type: 'match', event_date: '2026-05-01', tenant_id: 'ten1' }];
    mockGet.mockResolvedValue({ data: events });
    const result = await fetchSportsEvents('tenant-uuid', true, 10);
    expect(mockGet).toHaveBeenCalledWith('/activities/sports/events', {
      params: { upcoming: 'true', limit: 10 },
    });
    expect(result[0].id).toBe('ev1');
  });

  it('fetchSportsEvents uses defaults (upcoming=true, limit=15) and never leaks tenant into limit', async () => {
    mockGet.mockResolvedValue({ data: [] });
    await fetchSportsEvents('tenant-uuid');
    expect(mockGet).toHaveBeenCalledWith('/activities/sports/events', {
      params: { upcoming: 'true', limit: 15 },
    });
    // Regression: before the leading _tenantId param, the tenant UUID bound to
    // `upcoming` and the real upcoming(boolean) bound to `limit`.
    const [, opts] = mockGet.mock.calls[0] as [string, { params: { limit: number } }];
    expect(opts.params.limit).toBe(15);
    expect(typeof opts.params.limit).toBe('number');
  });

  it('createSportsEvent calls POST /activities/sports/events with the real CreateSportsEventDto fields', async () => {
    const event = { id: 'ev1', team_id: 't1', event_type: 'football', event_date: '2026-05-01', tenant_id: 'ten1' };
    mockPost.mockResolvedValue({ data: event });
    // Hook signature: createSportsEvent(profile.tenant_id, input)
    const result = await createSportsEvent('11111111-2222-3333-4444-555555555555', {
      eventType: 'match',
      sport: 'football',
      opponent: 'Rivals FC',
      location: 'Main Pitch',
      date: '2026-05-01',
      notes: 'Kickoff 4pm',
    });
    // Body must satisfy the backend DTO (name/sport required; location not venue;
    // forbidNonWhitelisted rejects team_id/event_type/venue).
    expect(mockPost).toHaveBeenCalledWith('/activities/sports/events', {
      name: 'match vs Rivals FC',
      sport: 'football',
      opponent: 'Rivals FC',
      location: 'Main Pitch',
      event_date: '2026-05-01',
      notes: 'Kickoff 4pm',
    });
    // Regression guard: the leading tenant UUID must NOT leak into any body field.
    const [, body] = mockPost.mock.calls[0] as [string, Record<string, unknown>];
    for (const v of Object.values(body)) {
      expect(v).not.toBe('11111111-2222-3333-4444-555555555555');
    }
    // And the real payload must be present (not all-undefined as before the fix).
    expect(body.event_date).toBe('2026-05-01');
    expect(body.opponent).toBe('Rivals FC');
    expect(result.id).toBe('ev1');
  });

  it('createSportsEvent derives name from eventType when no name/opponent given', async () => {
    mockPost.mockResolvedValue({ data: { id: 'ev2' } });
    await createSportsEvent('tenant-uuid', {
      eventType: 'practice',
      sport: 'basketball',
      date: '2026-06-01',
    });
    expect(mockPost).toHaveBeenCalledWith(
      '/activities/sports/events',
      expect.objectContaining({ name: 'practice', sport: 'basketball', event_date: '2026-06-01' })
    );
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
