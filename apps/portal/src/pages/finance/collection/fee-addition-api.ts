/** FR-019.j: record, approve and withdraw an additional fee. */
import { backendApi } from '@/lib/api/backend-api-client';
import { collectionMutation, collectionRead } from './collection-online-only';
import type { NamedFee } from './fee-replacement-api';

export interface FeeAddition {
  school_name: string;
  id: string;
  status: 'waiting' | 'approved' | 'withdrawn';
  new_fee_name: string;
  old_fee_name: string;
  reason: string;
  mine: boolean;
}

const post = (intentId: string, path: string, body: object) =>
  collectionMutation(intentId, () =>
    backendApi.post(`/finance/fee-additions${path}`, body, {
      headers: { 'Idempotency-Key': intentId },
    })
  );

export async function recordFeeAddition(
  intentId: string,
  at: { refusedItem: string; year: string },
  fee: NamedFee,
  billed: NamedFee,
  reason: string
) {
  const { data } = await post(intentId, '', {
    batch_item_id: at.refusedItem,
    academic_year_id: at.year,
    new_fee_kind: fee.kind,
    new_fee_id: fee.id,
    old_fee_kind: billed.kind,
    old_fee_id: billed.id,
    reason: reason.trim(),
  });
  return data;
}

export async function actOnFeeAddition(intentId: string, id: string, act: 'approve' | 'withdraw') {
  const { data } = await post(intentId, `/${id}/${act}`, {});
  return data;
}

export async function listFeeAdditions(): Promise<FeeAddition[]> {
  const rows: FeeAddition[] = [];
  let cursor: string | null = null;
  do {
    const query: string = cursor ? `?cursor=${cursor}` : '';
    const { data }: { data: { rows: FeeAddition[]; next_cursor: string | null } } =
      await collectionRead(() =>
        backendApi.get<{ rows: FeeAddition[]; next_cursor: string | null }>(
          `/finance/fee-additions${query}`
        )
      );
    rows.push(...data.rows);
    cursor = data.next_cursor;
  } while (cursor);
  return rows;
}
