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

export interface HouseLeaderboardEntry {
  house: House;
  totalPoints: number;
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
  students?: {
    id: string;
    first_name: string;
    last_name: string;
    admission_number: string;
  } | null;
  users?: {
    id: string;
    first_name: string;
    last_name: string;
  } | null;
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
  name: string;
  color?: string;
  motto?: string;
  house_master_id?: string;
}): Promise<House> {
  // organization_id is derived server-side from the JWT tenant (it is a
  // NOT-NULL FK the client must never set); the backend DTO rejects any
  // un-whitelisted field, so send only name/color/motto/house_master_id.
  const { data } = await backendApi.post<House>('/activities/houses', input);
  return data;
}

export async function fetchHouses(organizationId: string) {
  const { data } = await backendApi.get('/activities/houses/list', {
    params: { organization_id: organizationId },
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
  // The UI lets a teacher enter a negative value to deduct points ("use
  // negative for deduction"). The backend exposes two routes that share the
  // same AwardHousePointsDto (@Min(1)): POST .../points awards and
  // POST .../deduct subtracts. Route by sign and send the magnitude, since
  // both DTOs reject <= 0. A zero entry is meaningless and must be rejected
  // before it reaches the backend (which would 400).
  const magnitude = Math.abs(Math.trunc(input.points));
  if (!magnitude) {
    throw new Error('Points must be a non-zero whole number');
  }
  const isDeduct = input.points < 0;
  const path = isDeduct
    ? `/activities/houses/${input.house_id}/deduct`
    : `/activities/houses/${input.house_id}/points`;
  const { data } = await backendApi.post<HousePoint>(path, {
    studentId: input.student_id,
    points: magnitude,
    reason: input.reason,
    category: input.category,
  });
  return data;
}

export async function getHousePointsLeaderboard(
  academicYearId?: string,
): Promise<HouseLeaderboardEntry[]> {
  const { data } = await backendApi.get<HouseLeaderboardEntry[]>(
    '/activities/houses/leaderboard',
    { params: academicYearId ? { academicYearId } : undefined }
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
  status?: BehaviorIncident['status'];
}): Promise<BehaviorIncident> {
  // reported_by is derived server-side from req.user.sub; the backend
  // CreateIncidentDto whitelists only these 8 fields (student_id,
  // incident_type, description, severity, incident_date, status, location,
  // witnesses), so sending reported_by would 400 via forbidNonWhitelisted.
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
}): Promise<BehaviorIncident[]> {
  const { data } = await backendApi.get<BehaviorIncident[]>('/disciplinary/incidents', { params });
  return data;
}

// ============= DISCIPLINE ACTIONS =============

export async function createDisciplineAction(input: {
  incident_id: string;
  action_type: DisciplineAction['action_type'];
  action_date: string;
  duration_days?: number;
  description?: string;
}): Promise<DisciplineAction> {
  // assigned_by is derived server-side from req.user.sub; the backend
  // CreateActionDto whitelists only these 5 fields (incident_id, action_type,
  // action_date, duration_days, description, plus optional notes), so sending
  // assigned_by would 400 via forbidNonWhitelisted.
  const { data } = await backendApi.post<DisciplineAction>('/disciplinary/actions', input);
  return data;
}

export async function completeDisciplineAction(id: string, notes?: string) {
  const { data } = await backendApi.post(`/disciplinary/actions/${id}/complete`, { notes });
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
