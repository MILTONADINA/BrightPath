/**
 * Types and constants for ResearchProjectDialog.
 * Extracted to keep the .tsx file as a component-only export
 * (required by react-refresh/only-export-components).
 */

export interface ResearchProjectFormData {
  academic_program_id?: string;
  title: string;
  // Quoted, not decorative: a bare `abstract:` member is a MODIFIER to a
  // TSX parser, which makes this type-only module unparsable for every
  // JSX-aware rule in .claude/semgrep (the scan then reports a partial parse
  // and goes blind here). The quoted key is the same property.
  "abstract": string;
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
