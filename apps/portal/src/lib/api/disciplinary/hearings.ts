/**
 * Disciplinary API - Hearings, Sanctions, Counseling & Stats
 */

import { backendApi } from '../backendApi';
import type {
  DisciplinaryHearing,
  DisciplinarySanction,
  CounselingSession,
  HearingFilters,
  SanctionFilters,
  DisciplinaryStats,
  StudentBehaviorSummary,
} from './types';
import { fetchAllNumberedRows } from '../pagination';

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
  const rows = await fetchAllNumberedRows<DisciplinaryHearing>(
    (page) => backendApi.get('/disciplinary/hearings', {
      params: { ...filters, page, limit: 100 },
    }),
    { resource: 'Disciplinary hearings', maxRows: 10_000 },
  );
  // Server rows expose `decision`/`decision_rationale`, not `status`/`outcome`;
  // alias them at this boundary so page readers (DisciplinaryManager) show the
  // real hearing state and outcome instead of a stuck "scheduled"/"-".
  return rows.map((row) => ({
    ...row,
    status: (row as { status?: string }).status ?? row.decision,
    outcome: (row as { outcome?: string }).outcome ?? row.decision_rationale,
  }));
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
  return fetchAllNumberedRows<DisciplinarySanction>(
    (page) => backendApi.get('/disciplinary/sanctions', {
      params: { ...filters, page, limit: 100 },
    }),
    { resource: 'Disciplinary sanctions', maxRows: 10_000 },
  );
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
