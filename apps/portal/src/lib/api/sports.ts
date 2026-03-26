/**
 * Sports API Service
 *
 * Handles teams, events, and results.
 * All endpoints are authenticated via JWT - tenant context is derived from token.
 */

import { backendApi } from './backendApi';

// ============================================================================
// TYPES
// ============================================================================

export interface SportsTeam {
  id: string;
  tenant_id: string;
  name: string;
  sport: string;
  category?: string | null;
  coach_id?: string | null;
  sports_team_members?: { id: string; status: string }[];
}

export interface SportsEvent {
  id: string;
  tenant_id: string;
  team_id: string;
  event_type: string;
  opponent?: string | null;
  venue?: string | null;
  event_date: string;
  result?: 'win' | 'loss' | 'draw' | null;
  score_for?: number | null;
  score_against?: number | null;
  notes?: string | null;
  sports_teams?: { name: string; sport: string };
}

export interface SportsStats {
  teams: number;
  athletes: number;
  upcomingEvents: number;
  recentWins: number;
}

export interface CreateEventInput {
  teamId: string;
  eventType: string;
  opponent?: string;
  venue?: string;
  date: string;
  notes?: string;
}

// ============================================================================
// STATS
// ============================================================================

/**
 * Fetch sports stats.
 */
export async function fetchSportsStats(): Promise<SportsStats> {
  const { data } = await backendApi.get<SportsStats>('/activities/sports/stats');
  return data;
}

// ============================================================================
// TEAMS
// ============================================================================

/**
 * Fetch sports teams.
 */
export async function fetchSportsTeams(): Promise<SportsTeam[]> {
  const { data } = await backendApi.get<SportsTeam[]>('/activities/sports/teams');
  return data;
}

/**
 * Create a sports team.
 */
export async function createSportsTeam(
  input: Omit<SportsTeam, 'id' | 'tenant_id'>
): Promise<SportsTeam> {
  const { data } = await backendApi.post<SportsTeam>(
    '/activities/sports/teams',
    input
  );
  return data;
}

// ============================================================================
// EVENTS
// ============================================================================

/**
 * Fetch sports events.
 */
export async function fetchSportsEvents(
  upcoming = true,
  limit = 15
): Promise<SportsEvent[]> {
  const { data } = await backendApi.get<SportsEvent[]>(
    '/activities/sports/events',
    { params: { upcoming: String(upcoming), limit } }
  );
  return data;
}

/**
 * Create a sports event.
 */
export async function createSportsEvent(
  input: CreateEventInput
): Promise<SportsEvent> {
  const { data } = await backendApi.post<SportsEvent>(
    '/activities/sports/events',
    {
      team_id: input.teamId,
      event_type: input.eventType,
      opponent: input.opponent,
      venue: input.venue,
      event_date: input.date,
      notes: input.notes,
    }
  );
  return data;
}

/**
 * Update event result.
 */
export async function updateEventResult(
  eventId: string,
  result: 'win' | 'loss' | 'draw',
  scoreFor?: number,
  scoreAgainst?: number
): Promise<SportsEvent> {
  const { data } = await backendApi.patch<SportsEvent>(
    `/activities/sports/events/${eventId}`,
    { result, score_for: scoreFor, score_against: scoreAgainst }
  );
  return data;
}
