export interface ClearanceFacts {
  learner_ref: string;
  kind: string;
  status: 'OPEN' | 'CLEARED' | 'RESTRICTED';
  supersedes_id?: string;
  intent_id: string;
  policy_version_id?: string;
  restriction_scope?: string;
  notice_ref?: string;
  appeal_until?: Date;
}

export function clearanceView(
  row: {
    id: string;
    kind: string;
    status: string;
    restriction_scope: string | null;
    notice_ref: string | null;
    appeal_until: Date | null;
    version_no: number;
    supersedes_id: string | null;
  },
  replayed: boolean,
) {
  return {
    id: row.id,
    kind: row.kind,
    status: row.status,
    restriction_scope: row.restriction_scope,
    notice_ref: row.notice_ref,
    appeal_until: row.appeal_until?.toISOString() ?? null,
    version_no: row.version_no,
    supersedes_id: row.supersedes_id,
    replayed,
  };
}
