/**
 * TVET (Technical & Vocational Education) API Service
 *
 * Handles competency assessments, industry attachments, and TVET dashboard operations.
 * All endpoints are authenticated via JWT - tenant context is derived from token.
 */

import { backendApi } from './backendApi';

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

// ============================================================================
// INDUSTRY ATTACHMENTS
// ============================================================================

type CreateAttachmentInput = Omit<
  IndustryAttachment,
  'id' | 'tenant_id' | 'status' | 'created_at' | 'updated_at' | 'students'
>;

/**
 * Create an industry attachment request.
 */
export async function createIndustryAttachment(
  input: CreateAttachmentInput
): Promise<IndustryAttachment> {
  const { data } = await backendApi.post<IndustryAttachment>(
    '/tvet/attachments',
    input
  );
  return data;
}

/**
 * Fetch industry attachments with optional filters.
 */
export async function fetchStudentAttachments(
  studentId?: string,
  status?: AttachmentStatus
): Promise<IndustryAttachment[]> {
  const { data } = await backendApi.get<IndustryAttachment[]>(
    '/tvet/attachments',
    {
      params: { studentId, status },
    }
  );
  return data;
}

/**
 * Fetch a single attachment by ID.
 */
export async function fetchAttachmentById(
  id: string
): Promise<IndustryAttachment> {
  const { data } = await backendApi.get<IndustryAttachment>(
    `/tvet/attachments/${id}`
  );
  return data;
}

/**
 * Update an attachment.
 */
export async function updateAttachment(
  id: string,
  input: Partial<CreateAttachmentInput>
): Promise<IndustryAttachment> {
  const { data } = await backendApi.patch<IndustryAttachment>(
    `/tvet/attachments/${id}`,
    input
  );
  return data;
}

/**
 * Approve an industry attachment.
 */
export async function approveIndustryAttachment(
  attachmentId: string
): Promise<IndustryAttachment> {
  const { data } = await backendApi.post<IndustryAttachment>(
    `/tvet/attachments/${attachmentId}/approve`
  );
  return data;
}

/**
 * Start an attachment (mark as ongoing).
 */
export async function startAttachment(
  attachmentId: string
): Promise<IndustryAttachment> {
  const { data } = await backendApi.post<IndustryAttachment>(
    `/tvet/attachments/${attachmentId}/start`
  );
  return data;
}

/**
 * Update attachment status.
 */
export async function updateAttachmentStatus(
  attachmentId: string,
  status: AttachmentStatus
): Promise<IndustryAttachment> {
  const { data } = await backendApi.patch<IndustryAttachment>(
    `/tvet/attachments/${attachmentId}`,
    { status }
  );
  return data;
}

/**
 * Grade an industry attachment.
 */
export async function gradeIndustryAttachment(
  attachmentId: string,
  scores: {
    industry_supervisor_score: number;
    institution_assessor_score: number;
  }
): Promise<IndustryAttachment> {
  const { data } = await backendApi.post<IndustryAttachment>(
    `/tvet/attachments/${attachmentId}/grade`,
    scores
  );
  return data;
}

/**
 * Complete an attachment with evaluation score.
 */
export async function completeAttachment(
  attachmentId: string,
  evaluationScore: number
): Promise<IndustryAttachment> {
  const { data } = await backendApi.post<IndustryAttachment>(
    `/tvet/attachments/${attachmentId}/complete`,
    { evaluationScore }
  );
  return data;
}

// ============================================================================
// LOGBOOK ENTRIES
// ============================================================================

type CreateLogbookInput = Omit<
  AttachmentLogbook,
  'id' | 'tenant_id' | 'uploaded_at' | 'created_at' | 'updated_at'
>;

/**
 * Create a logbook entry for an attachment.
 */
export async function createLogbookEntry(
  input: CreateLogbookInput
): Promise<AttachmentLogbook> {
  const { data } = await backendApi.post<AttachmentLogbook>(
    `/tvet/attachments/${input.attachment_id}/logbook`,
    input
  );
  return data;
}

/**
 * Fetch logbook entries for an attachment.
 */
export async function fetchAttachmentLogbook(
  attachmentId: string
): Promise<AttachmentLogbook[]> {
  const { data } = await backendApi.get<AttachmentLogbook[]>(
    `/tvet/attachments/${attachmentId}/logbook`
  );
  return data;
}

/**
 * Update a logbook entry.
 */
export async function updateLogbookEntry(
  id: string,
  input: Partial<CreateLogbookInput>
): Promise<AttachmentLogbook> {
  const { data } = await backendApi.patch<AttachmentLogbook>(
    `/tvet/logbook/${id}`,
    input
  );
  return data;
}

/**
 * Approve a logbook entry.
 */
export async function approveLogbookEntry(
  id: string
): Promise<AttachmentLogbook> {
  const { data } = await backendApi.post<AttachmentLogbook>(
    `/tvet/logbook/${id}/approve`
  );
  return data;
}

// ============================================================================
// STUDENT PROGRESS
// ============================================================================

/**
 * Get student competency progress summary.
 */
export async function getCompetencyCompletionSummary(
  studentId: string,
  programId?: string
): Promise<StudentProgress> {
  const { data } = await backendApi.get<StudentProgress>(
    `/tvet/students/${studentId}/progress`,
    { params: programId ? { programId } : undefined }
  );
  return data;
}

// ============================================================================
// DASHBOARD STATS
// ============================================================================

/**
 * Fetch general TVET statistics.
 */
export async function fetchTvetStats(): Promise<TvetStats> {
  const { data } = await backendApi.get<TvetStats>('/tvet/stats');
  return data;
}

/**
 * Fetch TVET Principal dashboard stats.
 */
export async function fetchTVETPrincipalStats(): Promise<TVETPrincipalStats> {
  const { data } = await backendApi.get<TVETPrincipalStats>(
    '/tvet/stats/principal'
  );
  return data;
}

/**
 * Fetch TVET Liaison dashboard stats.
 */
export async function fetchTVETLiaisonStats(): Promise<TVETLiaisonStats> {
  const { data } = await backendApi.get<TVETLiaisonStats>('/tvet/stats/liaison');
  return data;
}

/**
 * Fetch TVET HOD dashboard stats.
 */
export async function fetchTVETHODStats(): Promise<TVETHODStats> {
  const { data } = await backendApi.get<TVETHODStats>('/tvet/stats/hod');
  return data;
}

/**
 * Fetch TVET Workshop dashboard stats.
 */
export async function fetchTVETWorkshopStats(): Promise<TVETWorkshopStats> {
  const { data } = await backendApi.get<TVETWorkshopStats>(
    '/tvet/stats/workshop'
  );
  return data;
}

/**
 * Fetch competency pass rates by unit.
 */
export async function fetchCompetencyPassRates(): Promise<CompetencyPassRates> {
  const { data } = await backendApi.get<CompetencyPassRates>(
    '/tvet/stats/pass-rates'
  );
  return data;
}

// ============================================================================
// INSTRUCTOR ENDPOINTS
// ============================================================================

/**
 * Fetch instructor's assigned competency units.
 */
export async function fetchInstructorUnits(): Promise<CompetencyUnit[]> {
  const { data } = await backendApi.get<CompetencyUnit[]>(
    '/tvet/instructor/units'
  );
  return data;
}

/**
 * Get pending assessments count for current instructor.
 */
export async function fetchPendingAssessmentsCount(): Promise<number> {
  const { data } = await backendApi.get<number>(
    '/tvet/instructor/pending-assessments'
  );
  return data;
}

/**
 * Get trainee count for current instructor.
 */
export async function fetchInstructorTraineeCount(): Promise<number> {
  const { data } = await backendApi.get<number>(
    '/tvet/instructor/trainee-count'
  );
  return data;
}

/**
 * Get pending logbook entries count.
 */
export async function fetchPendingLogbooksCount(): Promise<number> {
  const { data } = await backendApi.get<number>('/tvet/logbooks/pending-count');
  return data;
}

// ============================================================================
// TRADE DEPARTMENTS
// ============================================================================

export interface Trade {
  id: string;
  name: string;
  code: string;
  trade_category?: string | null;
  description?: string | null;
  is_active: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface CreateTradePayload {
  name: string;
  code: string;
  trade_category?: string;
  description?: string;
}

export interface UpdateTradePayload {
  name?: string;
  code?: string;
  trade_category?: string;
  description?: string;
  is_active?: boolean;
}

/**
 * Fetch all trades for the current tenant.
 */
export async function fetchTrades(): Promise<Trade[]> {
  const { data } = await backendApi.get<Trade[]>('/tvet/trades');
  return data;
}

/**
 * Fetch a single trade by ID.
 */
export async function getTradeById(id: string): Promise<Trade> {
  const { data } = await backendApi.get<Trade>(`/tvet/trades/${id}`);
  return data;
}

/**
 * Create a new trade department.
 */
export async function createTrade(payload: CreateTradePayload): Promise<Trade> {
  const { data } = await backendApi.post<Trade>('/tvet/trades', payload);
  return data;
}

/**
 * Update an existing trade department.
 */
export async function updateTrade(id: string, payload: UpdateTradePayload): Promise<Trade> {
  const { data } = await backendApi.patch<Trade>(`/tvet/trades/${id}`, payload);
  return data;
}

/**
 * Delete a trade department.
 */
export async function deleteTrade(id: string): Promise<{ success: boolean; message: string }> {
  const { data } = await backendApi.delete<{ success: boolean; message: string }>(`/tvet/trades/${id}`);
  return data;
}

// ============================================================================
// INDUSTRY PARTNERS
// ============================================================================

export interface Partner {
  id: string;
  company_name: string;
  industry_sector?: string | null;
  contact_person?: string | null;
  contact_email?: string | null;
  contact_phone?: string | null;
  city?: string | null;
  country?: string | null;
  is_active: boolean;
  max_attachment_slots?: number | null;
  created_at?: string;
  updated_at?: string;
}

export interface CreatePartnerPayload {
  company_name: string;
  industry_sector?: string;
  contact_person?: string;
  contact_email?: string;
  contact_phone?: string;
  city?: string;
  max_attachment_slots?: number;
}

export interface UpdatePartnerPayload {
  company_name?: string;
  industry_sector?: string;
  contact_person?: string;
  contact_email?: string;
  contact_phone?: string;
  city?: string;
  max_attachment_slots?: number;
  is_active?: boolean;
}

/**
 * Fetch all industry partners for the current tenant.
 */
export async function fetchPartners(): Promise<Partner[]> {
  const { data } = await backendApi.get<Partner[]>('/tvet/partners');
  return data;
}

/**
 * Fetch a single partner by ID.
 */
export async function getPartnerById(id: string): Promise<Partner> {
  const { data } = await backendApi.get<Partner>(`/tvet/partners/${id}`);
  return data;
}

/**
 * Create a new industry partner.
 */
export async function createPartner(payload: CreatePartnerPayload): Promise<Partner> {
  const { data } = await backendApi.post<Partner>('/tvet/partners', payload);
  return data;
}

/**
 * Update an existing industry partner.
 */
export async function updatePartner(id: string, payload: UpdatePartnerPayload): Promise<Partner> {
  const { data } = await backendApi.patch<Partner>(`/tvet/partners/${id}`, payload);
  return data;
}

/**
 * Delete an industry partner.
 */
export async function deletePartner(id: string): Promise<{ success: boolean; message: string }> {
  const { data } = await backendApi.delete<{ success: boolean; message: string }>(`/tvet/partners/${id}`);
  return data;
}

// ============================================================================
// EXTENDED FUNCTIONS FOR useTvet HOOK
// ============================================================================

export interface Placement {
  id: string;
  student_id: string;
  partner_id: string;
  attachment_id?: string;
  status: 'pending' | 'active' | 'completed' | 'cancelled';
  start_date: string;
  end_date: string;
  created_at: string;
  partner?: Partner;
  student?: { id: string; first_name: string; last_name: string };
}

export async function fetchPlacements(status?: string): Promise<Placement[]> {
  const { data } = await backendApi.get<Placement[]>('/tvet/placements', {
    params: status ? { status } : undefined,
  });
  return data;
}

export interface CompetencyUnitWithAssignments extends CompetencyUnit {
  instructor_count?: number;
  trainee_count?: number;
  assessment_count?: number;
}

export async function fetchCompetencyUnitsWithAssignments(): Promise<CompetencyUnitWithAssignments[]> {
  const { data } = await backendApi.get<CompetencyUnitWithAssignments[]>(
    '/tvet/competency-units?include=assignments'
  );
  return data;
}

// ============================================================================
// EQUIPMENT
// ============================================================================

export interface Equipment {
  id: string;
  name: string;
  code: string;
  description?: string;
  status: 'available' | 'in_use' | 'maintenance' | 'needs_repair' | 'retired';
  trade_id?: string;
  workshop_id?: string;
  quantity: number;
  available_quantity: number;
  created_at: string;
  updated_at: string;
}

export async function fetchEquipment(workshopId?: string): Promise<Equipment[]> {
  const { data } = await backendApi.get<Equipment[]>('/tvet/equipment', {
    params: workshopId ? { workshopId } : undefined,
  });
  return data;
}

// ============================================================================
// INSTRUCTOR WORKLOAD & ASSIGNMENTS
// ============================================================================

export interface InstructorWorkload {
  instructor_id: string;
  instructor_name: string;
  units_assigned: number;
  trainees_assigned: number;
  pending_assessments: number;
  completed_assessments: number;
}

export async function fetchInstructorWorkload(_tenantId?: string): Promise<InstructorWorkload[]> {
  const { data } = await backendApi.get<InstructorWorkload[]>('/tvet/instructors/workload');
  return data;
}

export async function assignInstructorToUnit(
  _tenantId: string,
  unitId: string,
  instructorId: string
): Promise<void> {
  await backendApi.post('/tvet/competency-units/assign', { unitId, instructorId });
}

// ============================================================================
// EQUIPMENT MANAGEMENT
// ============================================================================

export async function updateEquipmentStatus(
  equipmentId: string,
  status: Equipment['status']
): Promise<Equipment> {
  const { data } = await backendApi.patch<Equipment>(
    `/tvet/equipment/${equipmentId}`,
    { status }
  );
  return data;
}

export async function logEquipmentMaintenance(
  equipmentId: string,
  notes: string
): Promise<void> {
  await backendApi.post(`/tvet/equipment/${equipmentId}/maintenance`, { notes });
}


