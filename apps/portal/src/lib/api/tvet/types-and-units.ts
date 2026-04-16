/**
 * Tvet API — Types And Units
 */

import { backendApi } from '../backendApi';

/**
 * TVET (Technical & Vocational Education) API Service
 *
 * Handles competency assessments, industry attachments, and TVET dashboard operations.
 * All endpoints are authenticated via JWT - tenant context is derived from token.
 */



// ============================================================================
// TYPES - COMPETENCY UNITS
// ============================================================================

export interface CompetencyUnit {
  id: string;
  tenant_id: string;
  program_id: string;
  unit_code: string;
  unit_title: string;
  description?: string | null;
  theory_hours: number;
  practical_hours: number;
  total_hours: number;
  level: number;
  is_core: boolean;
  learning_outcomes?: string | null;
  assessment_criteria?: string | null;
  created_at: string;
  updated_at: string;
  programs?: { id: string; name: string };
}

export type CompetencyResult = 'competent' | 'not_yet_competent';

export interface CompetencyAssessment {
  id: string;
  tenant_id: string;
  student_id: string;
  unit_id: string;
  enrollment_id: string;
  theory_result?: CompetencyResult | null;
  practical_result?: CompetencyResult | null;
  overall_result: CompetencyResult;
  assessment_date?: string | null;
  assessor_id: string;
  attempt_number: number;
  feedback?: string | null;
  created_at: string;
  updated_at: string;
  competency_units?: CompetencyUnit;
  students?: { id: string; first_name: string; last_name: string };
}

// ============================================================================
// TYPES - INDUSTRY ATTACHMENTS
// ============================================================================

export type AttachmentStatus =
  | 'pending'
  | 'approved'
  | 'ongoing'
  | 'completed'
  | 'terminated';

export interface IndustryAttachment {
  id: string;
  tenant_id: string;
  student_id: string;
  enrollment_id: string;
  company_name: string;
  company_address?: string | null;
  company_contact_person?: string | null;
  company_contact_phone?: string | null;
  company_contact_email?: string | null;
  supervisor_name?: string | null;
  start_date: string;
  end_date: string;
  status: AttachmentStatus;
  industry_supervisor_score?: number | null;
  institution_assessor_score?: number | null;
  final_score?: number | null;
  approved_by?: string | null;
  approval_date?: string | null;
  completion_report?: string | null;
  created_at: string;
  updated_at: string;
  students?: { id: string; first_name: string; last_name: string };
}

export interface AttachmentLogbook {
  id: string;
  tenant_id: string;
  attachment_id: string;
  entry_date: string;
  week_number?: number | null;
  activities_description: string;
  skills_learned?: string | null;
  supervisor_signature_url?: string | null;
  supervisor_comments?: string | null;
  uploaded_at?: string | null;
  created_at: string;
  updated_at: string;
}

// ============================================================================
// TYPES - DASHBOARD STATS
// ============================================================================

export interface TVETPrincipalStats {
  students: number;
  instructors: number;
  trades: number;
  partners: number;
  activeAttachments: number;
  competencyUnits: number;
}

export interface TVETLiaisonStats {
  totalPartners: number;
  activePartners: number;
  activePlacements: number;
  pendingPlacements: number;
}

export interface TVETHODStats {
  units: number;
  instructors: number;
  trainees: number;
  completedAssessments: number;
}

export interface TVETWorkshopStats {
  total: number;
  available: number;
  inUse: number;
  maintenance: number;
  needsRepair: number;
}

export interface TvetStats {
  totalCompetencyUnits: number;
  totalAssessments: number;
  competentAssessments: number;
  competencyRate: number;
  activeAttachments: number;
  pendingAttachmentApprovals: number;
}

export interface CompetencyPassRates {
  [unitId: string]: { total: number; passed: number };
}

export interface StudentProgress {
  progress: Array<{
    unit: CompetencyUnit;
    status: string;
    latestAssessment?: CompetencyAssessment;
    attemptCount: number;
  }>;
  summary: {
    totalUnits: number;
    competentUnits: number;
    progressPercentage: number;
    notYetCompetent: number;
    notAssessed: number;
  };
}

// ============================================================================
// COMPETENCY UNITS
// ============================================================================

type CreateCompetencyUnitInput = Omit<
  CompetencyUnit,
  'id' | 'tenant_id' | 'created_at' | 'updated_at' | 'programs'
>;

/**
 * Create a new competency unit.
 */
export async function createCompetencyUnit(
  input: CreateCompetencyUnitInput
): Promise<CompetencyUnit> {
  const { data } = await backendApi.post<CompetencyUnit>(
    '/tvet/competency-units',
    input
  );
  return data;
}

/**
 * Fetch competency units, optionally filtered by program.
 */
export async function fetchCompetencyUnits(
  programId?: string,
  level?: number,
  search?: string
): Promise<CompetencyUnit[]> {
  const { data } = await backendApi.get<CompetencyUnit[]>(
    '/tvet/competency-units',
    {
      params: { programId, level, search },
    }
  );
  return data;
}

/**
 * Fetch a single competency unit by ID.
 */
export async function fetchCompetencyUnitById(
  id: string
): Promise<CompetencyUnit> {
  const { data } = await backendApi.get<CompetencyUnit>(
    `/tvet/competency-units/${id}`
  );
  return data;
}

/**
 * Update a competency unit.
 */
export async function updateCompetencyUnit(
  id: string,
  input: Partial<CreateCompetencyUnitInput>
): Promise<CompetencyUnit> {
  const { data } = await backendApi.patch<CompetencyUnit>(
    `/tvet/competency-units/${id}`,
    input
  );
  return data;
}

/**
 * Delete a competency unit.
 */
export async function deleteCompetencyUnit(id: string): Promise<void> {
  await backendApi.delete(`/tvet/competency-units/${id}`);
}

// ============================================================================
// COMPETENCY ASSESSMENTS
// ============================================================================

type CreateAssessmentInput = Omit<
  CompetencyAssessment,
  | 'id'
  | 'tenant_id'
  | 'overall_result'
  | 'assessor_id'
  | 'created_at'
  | 'updated_at'
  | 'competency_units'
  | 'students'
>;

/**
 * Create a competency assessment for a student.
 */
export async function assessCompetency(
  input: CreateAssessmentInput
): Promise<CompetencyAssessment> {
  const { data } = await backendApi.post<CompetencyAssessment>(
    '/tvet/assessments',
    input
  );
  return data;
}

/**
 * Fetch competency assessments with optional filters.
 */
export async function fetchStudentCompetencies(
  studentId?: string,
  unitId?: string,
  result?: CompetencyResult
): Promise<CompetencyAssessment[]> {
  const { data } = await backendApi.get<CompetencyAssessment[]>(
    '/tvet/assessments',
    {
      params: { studentId, unitId, result },
    }
  );
  return data;
}

/**
 * Update a competency assessment.
 */
export async function updateCompetencyAssessment(
  id: string,
  input: Partial<CreateAssessmentInput>
): Promise<CompetencyAssessment> {
  const { data } = await backendApi.patch<CompetencyAssessment>(
    `/tvet/assessments/${id}`,
    input
  );
  return data;
}

/**
 * Delete a competency assessment.
 */
export async function deleteCompetencyAssessment(id: string): Promise<void> {
  await backendApi.delete(`/tvet/assessments/${id}`);
}
