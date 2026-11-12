/** Response shape of a progression decision (no evidence payload, no rule body). */
export function progressionView(
  row: {
    id: string;
    kind: string;
    outcome_code: string;
    version_no: number;
    supersedes_id: string | null;
    notice_ref: string;
    appeal_until: Date;
    support_start: Date | null;
    support_end: Date | null;
  },
  replayed: boolean,
) {
  return {
    id: row.id,
    kind: row.kind,
    outcome_code: row.outcome_code,
    version_no: row.version_no,
    supersedes_id: row.supersedes_id,
    notice_ref: row.notice_ref,
    appeal_until: row.appeal_until.toISOString(),
    support_start: row.support_start?.toISOString().slice(0, 10) ?? null,
    support_end: row.support_end?.toISOString().slice(0, 10) ?? null,
    replayed,
  };
}
