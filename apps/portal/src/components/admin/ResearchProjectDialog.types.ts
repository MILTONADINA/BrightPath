/**
 * Types and constants for ResearchProjectDialog.
 * Extracted to keep the .tsx file as a component-only export
 * (required by react-refresh/only-export-components).
 */

export interface ResearchProjectFormData {
  title: string;
  abstract: string;
  research_type: string;
  student_program_enrollment_id: string;
  supervisor_id: string;
  co_supervisor_id: string;
  status: string;
  proposal_date: string;
  keywords: string;
}

export const INITIAL_FORM_DATA: ResearchProjectFormData = {
  title: "",
  abstract: "",
  research_type: "",
  student_program_enrollment_id: "",
  supervisor_id: "",
  co_supervisor_id: "",
  status: "proposal",
  proposal_date: "",
  keywords: "",
};
