import { type ResearchStaffFeedbackAudience } from '@/lib/api/university/research-supervision';

export const DECISION_LABEL: Record<string, string> = {
  approve: 'Approved',
  require_revision: 'Revision required',
  reject: 'Rejected',
  refer_for_ethics: 'Referred for ethics review',
};

export const AUDIENCE_LABEL: Record<ResearchStaffFeedbackAudience, string> = {
  supervisor_assigned: 'Assigned supervisor',
  registrar_scope: 'Registrar',
};
