import type {
  DraftRow,
  PublicationRow,
} from './commercial-policy-store.helper';

/** The stored row without its replay key and digest. */
export function draftView(row: DraftRow) {
  return {
    id: row.id,
    tenant_id: row.tenant_id,
    notice_period_days: row.notice_period_days,
    appeal_period_days: row.appeal_period_days,
    reactivation_window_days: row.reactivation_window_days,
    retained_paths: row.retained_paths,
    source_ref: row.source_ref,
    effective_from: row.effective_from,
    valid_to: row.valid_to,
    reason: row.reason,
    drafted_by: row.drafted_by,
    created_at: row.created_at,
  };
}

export function publicationView(row: PublicationRow) {
  return {
    draft_id: row.draft_id,
    policy_id: row.policy_id,
    version: row.version,
    in_force_from: row.in_force_from,
    published_by: row.published_by,
  };
}
