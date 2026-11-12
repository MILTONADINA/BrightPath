/**
 * Disciplinary API - Incidents & Actions
 */

import { backendApi } from '../backendApi';
import type {
  DisciplinaryIncident,
  BehaviorIncident,
  DisciplinaryAction,
  IncidentFilters,
} from './types';
import { fetchAllNumberedRows } from '../pagination';

// ============================================================================
// INCIDENTS
// ============================================================================

export type CreateIncidentInput = Omit<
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
  const { category, ...canonicalFilters } = filters ?? {};
  const rows = await fetchAllNumberedRows<BehaviorIncident>(
    (page) => backendApi.get('/disciplinary/incidents', {
      params: {
        ...canonicalFilters,
        ...(canonicalFilters.incidentType || !category
          ? {}
          : { incidentType: category }),
        page,
        limit: 100,
      },
    }),
    { resource: 'Disciplinary incidents', maxRows: 10_000 },
  );
  // Backend `behavior_incidents` exposes `incident_type`, not `category`; backfill
  // `category` at this boundary so every read consumer (DisciplinaryManager /
  // DisciplinaryDashboard) renders the type instead of "-".
  return rows.map((row) => ({
    ...row,
    category: row.category ?? row.incident_type ?? '',
  }));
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
 * Map the portal form shape onto the backend CreateIncidentDto/UpdateIncidentDto:
 * the form names the type field `category`, but the DTO whitelists only
 * `incident_type` (required on create) — so rename it and drop `category`,
 * otherwise forbidNonWhitelisted 400s the request.
 */
function toIncidentDtoPayload<T extends { category?: string; incident_type?: string }>(
  input: T
): Omit<T, 'category'> {
  const { category, incident_type, ...rest } = input;
  const mappedType = incident_type ?? category;
  return {
    ...(rest as Omit<T, 'category' | 'incident_type'>),
    ...(mappedType !== undefined ? { incident_type: mappedType } : {}),
  } as Omit<T, 'category'>;
}

/**
 * Create a disciplinary incident.
 */
export async function createIncident(
  input: CreateIncidentInput
): Promise<DisciplinaryIncident> {
  const { data } = await backendApi.post<DisciplinaryIncident>(
    '/disciplinary/incidents',
    toIncidentDtoPayload(input)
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
    toIncidentDtoPayload(input)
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
