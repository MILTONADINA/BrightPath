/**
 * Disciplinary API Service
 *
 * Handles student disciplinary incidents, actions, hearings, sanctions, and counseling.
 * All endpoints are authenticated via JWT - tenant context is derived from token.
 */

import { backendApi } from './backendApi';

// ============================================================================
// TYPES - INCIDENTS
// ============================================================================

export type IncidentSeverity = 'minor' | 'moderate' | 'major' | 'severe';
export type IncidentStatus = 'pending' | 'investigating' | 'resolved' | 'appealed';

export interface DisciplinaryIncident {
  id: string;
  tenant_id: string;
  student_id: string;
  incident_date: string;
  incident_type: IncidentSeverity;
  category: string;
  description: string;
  witnesses?: string;
  action_taken?: string;
  reported_by: string;
  status: IncidentStatus;
  resolution_date?: string;
  resolution_notes?: string;
  parent_notified: boolean;
  notification_date?: string;
  created_at: string;
  updated_at: string;
  students?: { id: string; first_name: string; last_name: string };
  reporter?: { id: string; first_name: string; last_name: string };
}

export interface BehaviorIncident {
  id: string;
  student_id: string;
  severity?: string;
  status: string;
  category: string;
  description: string;
  incident_date: string;
  reported_by?: string;
  tenant_id: string;
  created_at: string;
  updated_at: string;
  students?: { first_name: string; last_name: string } | null;
}

// ============================================================================
// TYPES - ACTIONS & SANCTIONS
// ============================================================================

export type ActionType =
  | 'warning'
  | 'detention'
  | 'suspension'
  | 'expulsion'
  | 'community_service'
  | 'counseling'
  | 'other';

export interface DisciplinaryAction {
  id: string;
  tenant_id: string;
  incident_id: string;
  action_type: ActionType;
  description: string;
  start_date?: string;
  end_date?: string;
  assigned_by: string;
  status?: string;
  notes?: string;
  created_at: string;
  updated_at: string;
}

export interface DisciplinarySanction {
  id: string;
  tenant_id: string;
  incident_id: string;
  student_id: string;
  sanction_type: string;
  description?: string;
  start_date?: string;
  end_date?: string;
  status: string;
  imposed_by: string;
  notes?: string;
  created_at: string;
  updated_at: string;
}

// ============================================================================
// TYPES - HEARINGS
// ============================================================================

export interface DisciplinaryHearing {
  id: string;
  tenant_id: string;
  incident_id: string;
  student_id: string;
  hearing_date: string;
  hearing_time?: string;
  location?: string;
  panel_members?: string;
  status: string;
  decision?: string;
  notes?: string;
  created_at: string;
  updated_at: string;
}

// ============================================================================
// TYPES - COUNSELING
// ============================================================================

export interface CounselingSession {
  id: string;
  tenant_id: string;
  student_id: string;
  counselor_id: string;
  session_date: string;
  session_type?: string;
  duration_minutes?: number;
  notes?: string;
  follow_up_required?: boolean;
  created_at: string;
  updated_at: string;
}

// ============================================================================
// TYPES - FILTERS & STATS
// ============================================================================

export interface IncidentFilters {
  studentId?: string;
  severity?: string;
  status?: string;
  category?: string;
  incidentType?: string;
  fromDate?: string;
  toDate?: string;
}

export interface HearingFilters {
  incidentId?: string;
  studentId?: string;
  status?: string;
  upcoming?: boolean;
}

export interface SanctionFilters {
  studentId?: string;
  incidentId?: string;
  type?: string;
  status?: string;
  active?: boolean;
}

export interface DisciplinaryStats {
  total: number;
  pending: number;
  thisMonth: number;
  bySeverity?: Record<string, number>;
}

export interface StudentBehaviorSummary {
  totalIncidents: number;
  openIncidents: number;
  activeSanctions: number;
  counselingSessions: number;
}

// ============================================================================
// INCIDENTS
// ============================================================================

type CreateIncidentInput = Omit<
  DisciplinaryIncident,
  | 'id'
  | 'tenant_id'
  | 'status'
  | 'parent_notified'
  | 'created_at'
  | 'updated_at'
  | 'students'
  | 'reporter'
>;

/**
 * Fetch disciplinary incidents with optional filters.
 */
export async function fetchDisciplinaryIncidents(
  filters?: IncidentFilters
): Promise<BehaviorIncident[]> {
  const { data } = await backendApi.get<BehaviorIncident[]>(
    '/disciplinary/incidents',
    { params: filters }
  );
  return data;
}

/**
 * Alias for fetchDisciplinaryIncidents with explicit filters.
 */
export async function fetchIncidentsWithFilters(
  filters?: IncidentFilters
): Promise<BehaviorIncident[]> {
  return fetchDisciplinaryIncidents(filters);
}

/**
 * Fetch a single incident by ID.
 */
export async function fetchIncidentById(
  id: string
): Promise<DisciplinaryIncident> {
  const { data } = await backendApi.get<DisciplinaryIncident>(
    `/disciplinary/incidents/${id}`
  );
  return data;
}

/**
 * Create a disciplinary incident.
 */
export async function createIncident(
  input: CreateIncidentInput
): Promise<DisciplinaryIncident> {
  const { data } = await backendApi.post<DisciplinaryIncident>(
    '/disciplinary/incidents',
    input
  );
  return data;
}

/**
 * Create an incident (alias with tenant context).
 */
export async function createIncidentWithTenant(
  incident: CreateIncidentInput
): Promise<DisciplinaryIncident> {
  return createIncident(incident);
}

/**
 * Update an incident.
 */
export async function updateIncident(
  id: string,
  input: Partial<CreateIncidentInput>
): Promise<DisciplinaryIncident> {
  const { data } = await backendApi.patch<DisciplinaryIncident>(
    `/disciplinary/incidents/${id}`,
    input
  );
  return data;
}

/**
 * Update incident by ID (alias).
 */
export async function updateIncidentById(
  id: string,
  input: Partial<CreateIncidentInput>
): Promise<DisciplinaryIncident> {
  return updateIncident(id, input);
}

/**
 * Resolve an incident.
 */
export async function resolveIncident(
  id: string,
  notes: string
): Promise<DisciplinaryIncident> {
  const { data } = await backendApi.patch<DisciplinaryIncident>(
    `/disciplinary/incidents/${id}`,
    {
      status: 'resolved',
      resolution_date: new Date().toISOString(),
      resolution_notes: notes,
    }
  );
  return data;
}

/**
 * Mark parent notified for an incident.
 */
export async function markParentNotified(
  id: string
): Promise<DisciplinaryIncident> {
  const { data } = await backendApi.patch<DisciplinaryIncident>(
    `/disciplinary/incidents/${id}`,
    {
      parent_notified: true,
      notification_date: new Date().toISOString(),
    }
  );
  return data;
}

/**
 * Delete an incident.
 */
export async function deleteIncident(id: string): Promise<void> {
  await backendApi.delete(`/disciplinary/incidents/${id}`);
}

// ============================================================================
// ACTIONS
// ============================================================================

type CreateActionInput = Omit<
  DisciplinaryAction,
  'id' | 'tenant_id' | 'created_at' | 'updated_at'
>;

/**
 * Add a disciplinary action to an incident.
 */
export async function addDisciplinaryAction(
  input: CreateActionInput
): Promise<DisciplinaryAction> {
  const { data } = await backendApi.post<DisciplinaryAction>(
    '/disciplinary/actions',
    input
  );
  return data;
}

/**
 * Update an action.
 */
export async function updateAction(
  id: string,
  input: Partial<CreateActionInput>
): Promise<DisciplinaryAction> {
  const { data } = await backendApi.patch<DisciplinaryAction>(
    `/disciplinary/actions/${id}`,
    input
  );
  return data;
}

/**
 * Complete an action.
 */
export async function completeAction(
  id: string,
  notes?: string
): Promise<DisciplinaryAction> {
  const { data } = await backendApi.post<DisciplinaryAction>(
    `/disciplinary/actions/${id}/complete`,
    { notes }
  );
  return data;
}

// ============================================================================
// HEARINGS
// ============================================================================

type CreateHearingInput = Omit<
  DisciplinaryHearing,
  'id' | 'tenant_id' | 'created_at' | 'updated_at'
>;

/**
 * Fetch disciplinary hearings.
 */
export async function fetchHearings(
  filters?: HearingFilters
): Promise<DisciplinaryHearing[]> {
  const { data } = await backendApi.get<DisciplinaryHearing[]>(
    '/disciplinary/hearings',
    { params: filters }
  );
  return data;
}

/**
 * Schedule a hearing.
 */
export async function scheduleHearing(
  input: CreateHearingInput
): Promise<DisciplinaryHearing> {
  const { data } = await backendApi.post<DisciplinaryHearing>(
    '/disciplinary/hearings',
    input
  );
  return data;
}

/**
 * Update a hearing.
 */
export async function updateHearing(
  id: string,
  input: Partial<CreateHearingInput>
): Promise<DisciplinaryHearing> {
  const { data } = await backendApi.patch<DisciplinaryHearing>(
    `/disciplinary/hearings/${id}`,
    input
  );
  return data;
}

/**
 * Record hearing outcome.
 */
export async function recordHearingOutcome(
  id: string,
  decision: string,
  notes: string,
  sanctionRecommended?: string
): Promise<DisciplinaryHearing> {
  const { data } = await backendApi.post<DisciplinaryHearing>(
    `/disciplinary/hearings/${id}/outcome`,
    { decision, notes, sanctionRecommended }
  );
  return data;
}

// ============================================================================
// SANCTIONS
// ============================================================================

type CreateSanctionInput = Omit<
  DisciplinarySanction,
  'id' | 'tenant_id' | 'created_at' | 'updated_at'
>;

/**
 * Fetch sanctions.
 */
export async function fetchSanctions(
  filters?: SanctionFilters
): Promise<DisciplinarySanction[]> {
  const { data } = await backendApi.get<DisciplinarySanction[]>(
    '/disciplinary/sanctions',
    { params: filters }
  );
  return data;
}

/**
 * Create a sanction.
 */
export async function createSanction(
  input: CreateSanctionInput
): Promise<DisciplinarySanction> {
  const { data } = await backendApi.post<DisciplinarySanction>(
    '/disciplinary/sanctions',
    input
  );
  return data;
}

/**
 * Update a sanction.
 */
export async function updateSanction(
  id: string,
  input: Partial<CreateSanctionInput>
): Promise<DisciplinarySanction> {
  const { data } = await backendApi.patch<DisciplinarySanction>(
    `/disciplinary/sanctions/${id}`,
    input
  );
  return data;
}

/**
 * Complete a sanction.
 */
export async function completeSanction(
  id: string,
  notes?: string
): Promise<DisciplinarySanction> {
  const { data } = await backendApi.post<DisciplinarySanction>(
    `/disciplinary/sanctions/${id}/complete`,
    { notes }
  );
  return data;
}

// ============================================================================
// COUNSELING
// ============================================================================

type CreateCounselingInput = Omit<
  CounselingSession,
  'id' | 'tenant_id' | 'created_at' | 'updated_at'
>;

/**
 * Create a counseling session.
 */
export async function createCounselingSession(
  input: CreateCounselingInput
): Promise<CounselingSession> {
  const { data } = await backendApi.post<CounselingSession>(
    '/disciplinary/counseling',
    input
  );
  return data;
}

/**
 * Fetch counseling sessions.
 */
export async function fetchCounselingSessions(
  studentId?: string,
  counselorId?: string
): Promise<CounselingSession[]> {
  const { data } = await backendApi.get<CounselingSession[]>(
    '/disciplinary/counseling',
    { params: { studentId, counselorId } }
  );
  return data;
}

/**
 * Update a counseling session.
 */
export async function updateCounselingSession(
  id: string,
  input: Partial<CreateCounselingInput>
): Promise<CounselingSession> {
  const { data } = await backendApi.patch<CounselingSession>(
    `/disciplinary/counseling/${id}`,
    input
  );
  return data;
}

// ============================================================================
// STATS & SUMMARIES
// ============================================================================

/**
 * Get disciplinary statistics.
 */
export async function getDisciplinaryStats(
  fromDate?: string,
  toDate?: string
): Promise<DisciplinaryStats> {
  const { data } = await backendApi.get<DisciplinaryStats>(
    '/disciplinary/stats',
    { params: { fromDate, toDate } }
  );
  return data;
}

/**
 * Get student behavior summary.
 */
export async function getStudentBehaviorSummary(
  studentId: string
): Promise<StudentBehaviorSummary> {
  const { data } = await backendApi.get<StudentBehaviorSummary>(
    `/disciplinary/students/${studentId}/summary`
  );
  return data;
}
