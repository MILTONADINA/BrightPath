/** FR-019.b and FR-019.d: the replacement act and the refused fees of a batch. */
import { backendApi } from '@/lib/api/backend-api-client';
import { collectionMutation, collectionRead } from './collection-online-only';
import { replacesFields, type FeeKind } from './replacement-targets';

export interface NamedFee {
  kind: FeeKind;
  id: string;
  name: string;
}

export interface RefusedReplacement {
  item_id: string;
  new_fees: NamedFee[];
  old_fees: NamedFee[];
}

export async function recordFeeReplacement(
  intentId: string,
  fee: { kind: FeeKind; id: string },
  replaced: string,
  reason: string,
) {
  const { data } = await collectionMutation(intentId, () =>
    backendApi.post(
      '/finance/fee-replacements',
      { fee_kind: fee.kind, fee_id: fee.id, ...replacesFields(replaced), reason: reason.trim() },
      { headers: { 'Idempotency-Key': intentId } },
    ),
  );
  return data;
}

/** Every refused learner of the batch whose old and new fees can be shown. */
export async function listReplacementRefusals(batchId: string): Promise<RefusedReplacement[]> {
  const rows: RefusedReplacement[] = [];
  let cursor: string | null = null;
  do {
    const params = new URLSearchParams({ batch_id: batchId });
    if (cursor) params.set('cursor', cursor);
    const { data } = await collectionRead(() =>
      backendApi.get<{ rows: RefusedReplacement[]; next_cursor: string | null }>(
        `/finance/fee-replacements/refusals?${params.toString()}`,
      ),
    );
    rows.push(...data.rows);
    cursor = data.next_cursor;
  } while (cursor);
  return rows;
}
