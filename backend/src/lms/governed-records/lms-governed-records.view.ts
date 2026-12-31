import { payloadsOf, type ContentScope } from './lms-governed-content.helper';
import type { GovernedRow } from './lms-governed-records.contract';

type Client = Parameters<typeof payloadsOf>[0];

/** What a caller sees; the stored request text never leaves. */
export async function governedViews(
  client: Client,
  scope: ContentScope,
  rows: GovernedRow[],
) {
  const payloads = await payloadsOf(client, scope, rows);
  return rows.map((row, index) => ({
    ...payloads[index],
    id: row.id,
    chainId: row.chain_id,
    version: row.version_no,
    stage: row.stage,
    action: row.action,
    reason: row.reason,
    evidenceRef: row.evidence_ref,
    drafterId: row.drafter_id,
    publisherId: row.publisher_id ?? null,
    effectiveFrom: row.effective_from,
    effectiveUntil: row.effective_until ?? null,
  }));
}

export async function governedView(
  client: Client,
  scope: ContentScope,
  row: GovernedRow,
) {
  return (await governedViews(client, scope, [row]))[0];
}
