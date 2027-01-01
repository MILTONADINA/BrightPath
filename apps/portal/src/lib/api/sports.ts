/**
 * Sports API Service
 *
 * Handles teams, events, and results.
 * All endpoints are authenticated via JWT - tenant context is derived from token.
 *
 * NOTE: every fetcher the hooks call accepts a leading `_tenantId` argument that
 * the calling hooks pass for cache-key/convention parity (see useSports.ts). It
 * is NOT forwarded to the backend (tenant is derived from the JWT) — but the
 * parameter MUST be declared so the real arguments bind to the correct
 * positions. Omitting it shifts every subsequent argument by one (the round-24
 * bursar defect class): the tenant UUID would land in the request body and the
 * real payload would be dropped, silently sending an all-undefined body.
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
  season?: string | null;
  coach_id?: string | null;
  sports_team_members?: { id: string; status: string }[];
}

/**
 * J095: the "New team" form payload. `intent_id` is one id per content: the
 * server replays it instead of creating the team twice, so a second-factor
 * step, a lost response or a retry answers with the first team.
 */
export interface CreateSportsTeamInput {
  name: string;
  sport: string;
  category?: string;
  coach_id?: string;
  season?: string;
  intent_id: string;
}

export interface SportsEvent {
  id: string;
  tenant_id: string;
  team_id?: string | null;
  event_type: string;
  /** Event title as stored (sports_events.name) — the honest label for a row. */
  name?: string | null;
  /** Sport as stored (sports_events.sport); the API writes event_type=sport. */
  sport?: string | null;
  opponent?: string | null;
  location?: string | null;
  event_date: string;
  result?: 'win' | 'loss' | 'draw' | null;
  score_for?: number | null;
  score_against?: number | null;
  notes?: string | null;
}

export interface SportsStats {
  teams: number;
  athletes: number;
  upcomingEvents: number;
  recentWins: number;
}

export interface CreateEventInput {
  /** Match category; folded into the derived event name and stored as sport. */
  eventType: string;
  /**
   * Event title — REQUIRED by the backend CreateSportsEventDto (@IsNotEmpty).
   * If omitted, the api-client derives one from eventType + opponent.
   */
  name?: string;
  /**
   * Sport — REQUIRED by the backend CreateSportsEventDto (@IsNotEmpty); the
   * backend also stores it as `event_type`. Supply the selected team's sport.
   */
  sport?: string;
  opponent?: string;
  location?: string;
  date: string;
  notes?: string;
}

// ============================================================================
// STATS
// ============================================================================

/**
 * Fetch sports stats.
 */
export async function fetchSportsStats(
  _tenantId: string
): Promise<SportsStats> {
  const { data } = await backendApi.get<SportsStats>('/activities/sports/stats');
  return data;
}

// ============================================================================
// TEAMS
// ============================================================================

/**
 * Fetch sports teams.
 */
export async function fetchSportsTeams(
  _tenantId: string
): Promise<SportsTeam[]> {
  const { data } = await backendApi.get<SportsTeam[]>('/activities/sports/teams');
  return data;
}

/**
 * Create a sports team.
 */
export async function createSportsTeam(
  input: CreateSportsTeamInput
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
  _tenantId: string,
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
  _tenantId: string,
  input: CreateEventInput
): Promise<SportsEvent> {
  // The backend CreateSportsEventDto whitelists ONLY: name, sport, opponent,
  // location, event_date, notes (global ValidationPipe is forbidNonWhitelisted).
  // Map the UI input
  // onto the real DTO field names/casing. `name` and `sport` are required: fall
  // back to deriving a sensible title and using the eventType as the sport when
  // the caller has not supplied them.
  const derivedName =
    input.name ||
    [input.eventType, input.opponent].filter(Boolean).join(' vs ') ||
    input.eventType;
  const { data } = await backendApi.post<SportsEvent>(
    '/activities/sports/events',
    {
      name: derivedName,
      sport: input.sport ?? input.eventType,
      opponent: input.opponent,
      location: input.location,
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
