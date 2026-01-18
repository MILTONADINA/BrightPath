/**
 * Behavior & Discipline Management API
 *
 * Track student behavior incidents and disciplinary actions.
 * All endpoints are authenticated via JWT - tenant context is derived from token.
 */

import { backendApi } from './backendApi';

// ============= INTERFACES =============

export interface House {
  id: string;
  tenant_id: string;
  organization_id: string;
  name: string;
  color?: string;
  motto?: string;
  house_master_id?: string;
  points_total: number;
  created_at: string;
  updated_at: string;
}

export interface HousePoint {
  id: string;
  tenant_id: string;
  house_id: string;
  student_id?: string;
  points: number;
  reason: string;
  category: 'academic' | 'sports' | 'conduct' | 'service' | 'arts' | 'other';
  awarded_by: string;
  awarded_date: string;
  created_at: string;
}

export interface BehaviorIncident {
  id: string;
  tenant_id: string;
  student_id: string;
  incident_type:
    | 'misconduct'
    | 'fighting'
    | 'bullying'
    | 'disrespect'
    | 'truancy'
    | 'academic_dishonesty'
    | 'substance_abuse'
    | 'vandalism'
    | 'theft'
    | 'other';
  severity: 'minor' | 'moderate' | 'major' | 'severe';
  incident_date: string;
  location?: string;
  description: string;
  witnesses?: string;
  reported_by: string;
  status: 'reported' | 'investigating' | 'resolved' | 'escalated';
  created_at: string;
  updated_at: string;
}

export interface DisciplineAction {
  id: string;
  tenant_id: string;
  incident_id: string;
  action_type:
    | 'warning'
    | 'detention'
    | 'suspension'
    | 'expulsion'
    | 'community_service'
    | 'parent_conference'
    | 'counseling'
    | 'loss_of_privileges'
    | 'other';
  action_date: string;
  duration_days?: number;
  description?: string;
  assigned_by: string;
  completed: boolean;
  completion_date?: string;
  notes?: string;
  created_at: string;
  updated_at: string;
}

// ============= HOUSE SYSTEM =============

export async function createHouse(input: {
  organization_id: string;
  name: string;
  color?: string;
  motto?: string;
  house_master_id?: string;
}): Promise<House> {
  const { data } = await backendApi.post<House>('/activities/houses', input);
  return data;
}

export async function fetchHouses(organizationId?: string) {
  const { data } = await backendApi.get('/activities/houses', {
    params: organizationId ? { organizationId } : undefined,
  });
  return data;
}

export async function awardHousePoints(input: {
  house_id: string;
  student_id?: string;
  points: number;
  reason: string;
  category: HousePoint['category'];
  awarded_by: string;
}): Promise<HousePoint> {
  const { data } = await backendApi.post<HousePoint>('/activities/house-points', input);
  return data;
}

export async function getHousePointsLeaderboard(_academicYearId?: string) {
  const { data } = await backendApi.get<Record<string, number>>(
    '/activities/house-points/leaderboard'
  );
  return data;
}

// ============= BEHAVIOR INCIDENTS =============

export async function createBehaviorIncident(input: {
  student_id: string;
  incident_type: BehaviorIncident['incident_type'];
  severity: BehaviorIncident['severity'];
  incident_date: string;
  location?: string;
  description: string;
  witnesses?: string;
  reported_by: string;
}): Promise<BehaviorIncident> {
  const { data } = await backendApi.post<BehaviorIncident>(
    '/disciplinary/incidents',
    input
  );
  return data;
}

export async function updateIncidentStatus(id: string, status: BehaviorIncident['status']) {
  const { data } = await backendApi.patch(`/disciplinary/incidents/${id}`, { status });
  return data;
}

export async function fetchBehaviorIncidents(params: {
  studentId?: string;
  status?: BehaviorIncident['status'];
  severity?: BehaviorIncident['severity'];
  startDate?: string;
  endDate?: string;
}) {
  const { data } = await backendApi.get('/disciplinary/incidents', { params });
  return data;
}

// ============= DISCIPLINE ACTIONS =============

export async function createDisciplineAction(input: {
  incident_id: string;
  action_type: DisciplineAction['action_type'];
  action_date: string;
  duration_days?: number;
  description?: string;
  assigned_by: string;
}): Promise<DisciplineAction> {
  const { data } = await backendApi.post<DisciplineAction>('/disciplinary/actions', input);
  return data;
}

export async function completeDisciplineAction(id: string, notes?: string) {
  const { data } = await backendApi.patch(`/disciplinary/actions/${id}/complete`, { notes });
  return data;
}

export async function getStudentBehaviorSummary(studentId: string) {
  const { data } = await backendApi.get<{
    total: number;
    minor: number;
    moderate: number;
    major: number;
    severe: number;
    resolved: number;
    pending: number;
  }>(`/disciplinary/students/${studentId}/summary`);
  return data;
}

// ============================================
// Legacy Adapter Functions
// ============================================
// These functions maintain compatibility with older frontend components 
// that query the 'behavior_records' table directly.
// TODO: Migrate database schema to unify 'behavior_records' and 'behavior_incidents'
// Legacy Adapter Functions were migrated to backend-first architecture

export interface LegacyBehaviorRecord {
  id: string;
  type: string;
  category: string;
  description: string;
  points: number;
  incident_date: string;
  created_at: string;
  student: {
    first_name: string;
    last_name: string;
    admission_number: string;
  };
  reporter: {
    first_name: string;
    last_name: string;
  };
}

export async function fetchLegacyBehaviorRecords(_tenantId?: string): Promise<LegacyBehaviorRecord[]> {
  const { data } = await backendApi.get<LegacyBehaviorRecord[]>('/disciplinary/legacy-records');
  return data;
}
