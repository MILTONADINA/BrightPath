/** Allowlisted projections of the governed records: no digests, no scope ids. */
export function typeView(row: {
  id: string;
  type_code: string;
  version: number;
  required_evidence_kinds: string[];
  created_at: Date;
}) {
  return {
    id: row.id,
    type_code: row.type_code,
    version: row.version,
    required_evidence_kinds: row.required_evidence_kinds,
    created_at: row.created_at,
  };
}

export function safetyView(row: {
  id: string;
  work_order_id: string;
  decision: string;
  authority_reference: string;
  recorded_at: Date;
}) {
  return {
    id: row.id,
    work_order_id: row.work_order_id,
    decision: row.decision,
    authority_reference: row.authority_reference,
    recorded_at: row.recorded_at,
  };
}

export function assignmentView(row: {
  id: string;
  round_id: string;
  officer_id: string;
  window_start: Date;
  window_end: Date;
  required_checkpoints: string[];
  created_at: Date;
  revocation: unknown;
}) {
  return {
    id: row.id,
    round_id: row.round_id,
    officer_id: row.officer_id,
    window_start: row.window_start,
    window_end: row.window_end,
    required_checkpoints: row.required_checkpoints,
    created_at: row.created_at,
    revoked: Boolean(row.revocation),
  };
}

export function revocationView(result: {
  revocation: { id: string; assignment_id: string; effective_at: Date };
  replayed: boolean;
}) {
  return {
    id: result.revocation.id,
    assignment_id: result.revocation.assignment_id,
    effective_at: result.revocation.effective_at,
    replayed: result.replayed,
  };
}
