/**
 * Disciplinary API - Shared Types
 */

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
  // Backend `behavior_incidents` exposes `incident_type`; the portal historically
  // read `category`. `category` is backfilled from `incident_type` at the fetch/
  // component boundary — both are optional here so normalizers can read either.
  incident_type?: string;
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
  hearing_date: string;
  hearing_time?: string;
  // Server column is `venue` (not `location`).
  venue?: string;
  panel_members?: unknown;
  // Server has no `student_id`/`status`/`notes` on the hearing row: the student
  // comes from the joined incident, and state is derived from decision/is_final.
  decision?: string;
  decision_rationale?: string;
  is_final?: boolean;
  created_at: string;
  updated_at: string;
  // `findHearings` includes the parent incident + its student for display.
  behavior_incidents?: {
    id: string;
    student_id: string;
    incident_type?: string;
    students?: { id?: string; first_name: string; last_name: string } | null;
  };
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
  totalSanctions?: number;
  counselingSessions: number;
}
