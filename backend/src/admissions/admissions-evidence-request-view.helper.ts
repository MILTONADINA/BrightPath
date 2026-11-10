export interface EvidenceRequestView {
  id: string;
  application_id: string;
  policy_version_id: string;
  purpose: string;
  deadline_policy_ref: string;
  delivery_state: string;
  intent_id: string;
  created_at: Date;
}

export function toEvidenceRequestView(row: {
  id: string;
  application_id: string;
  policy_version_id: string;
  purpose: string;
  deadline_policy_ref: string;
  delivery_state: string;
  intent_id: string;
  created_at: Date;
}): EvidenceRequestView {
  return {
    id: row.id,
    application_id: row.application_id,
    policy_version_id: row.policy_version_id,
    purpose: row.purpose,
    deadline_policy_ref: row.deadline_policy_ref,
    delivery_state: row.delivery_state,
    intent_id: row.intent_id,
    created_at: row.created_at,
  };
}
