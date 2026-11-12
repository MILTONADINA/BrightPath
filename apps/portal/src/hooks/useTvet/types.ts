/**
 * TVET - local types
 */

export interface CompetencyUnit {
  id: string;
  code: string;
  title: string;
  description?: string;
  level?: string;
  program_id?: string;
  credit_value?: number;
  theory_hours?: number;
  practical_hours?: number;
  programs?: { name: string };
  tenant_id: string;
}

export interface CompetencyAssessment {
  id: string;
  student_id: string;
  competency_unit_id: string;
  assessment_date: string;
  theory_result: 'competent' | 'not_yet_competent' | 'pending';
  practical_result: 'competent' | 'not_yet_competent' | 'pending';
  overall_result: 'competent' | 'not_yet_competent';
  remarks?: string;
  assessor_id?: string;
  competency_units?: CompetencyUnit;
  students?: { first_name: string; last_name: string };
  // Write-side (CreateCompetencyAssessmentDto) field names — the table columns
  // are `unit_id`, `enrollment_id`, `feedback` (NOT competency_unit_id/remarks),
  // and enrollment_id is a required FK on create.
  unit_id?: string;
  enrollment_id?: string;
  feedback?: string;
}

export interface IndustryAttachment {
  id: string;
  student_id: string;
  company_name: string;
  company_address?: string;
  supervisor_name?: string;
  supervisor_phone?: string;
  supervisor_email?: string;
  start_date: string;
  end_date: string;
  status: string;
  logbook_url?: string;
  evaluation_score?: number;
  institution_supervisor_id?: string;
  students?: { first_name: string; last_name: string };
  attachment_logbooks?: LogbookEntry[];
}

export interface LogbookEntry {
  id: string;
  attachment_id: string;
  entry_date: string;
  activities_description: string;
  skills_learned?: string;
  hours_worked?: number;
  supervisor_approved: boolean;
  supervisor_approved_at?: string;
  week_number?: number;
}

export interface StudentCompetencyProgress {
  progress: {
    unit: CompetencyUnit;
    /** not_assessed | uncertified | competent | not_yet_competent (feature 62 FR-007: from the bound rule decision only). */
    status: string;
    latestAssessment?: CompetencyAssessment;
    attemptCount: number;
    /** Feature 62 FR-007: the bound certification rule decision; null when no rule decided the unit. */
    certification?: {
      certification_rule_version_id: string;
      outcome: string;
      result_term: string | null;
    } | null;
  }[];
  summary: {
    totalUnits: number;
    competentUnits: number;
    progressPercentage: number;
    notYetCompetent: number;
    notAssessed: number;
    /** Feature 62 FR-007: assessed units with no bound rule decision. */
    uncertifiedUnits?: number;
  };
}

export interface TvetStats {
  totalCompetencyUnits: number;
  totalAssessments: number;
  competentAssessments: number;
  competencyRate: number;
  activeAttachments: number;
  pendingAttachmentApprovals: number;
}
