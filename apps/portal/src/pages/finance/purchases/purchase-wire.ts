import { backendApi } from '@/lib/api/backendApi';
import { toExactMoneyString } from '@/lib/exact-money';
import { collectionMutation, collectionRead } from '../collection/collection-online-only';

export interface PurchaseLine {
  supplier_id: string;
  description: string;
  amount: string;
  quantity: number;
}
export interface Board {
  preparer: boolean;
  suppliers: { id: string; name: string }[];
  currencies: string[];
  moreSuppliers: boolean;
  moreRequests: boolean;
  requests: {
    request_id: string;
    currency: string;
    status: string;
    canApprove: boolean;
    canReceive: boolean;
    total: string;
    lines: (PurchaseLine & { supplier_name: string })[];
  }[];
}
export type PurchaseInput = { currency: string; lines: PurchaseLine[] } |
  { request_id: string; action: 'APPROVE' | 'RECEIVE'; reason: string };

const path = '/finance/purchases';
export async function readBoard(page: number, supplierPage: number) {
  const { data } = await collectionRead(() => backendApi.get<Board>(path, { params: { page, supplierPage } }));
  return data;
}

export function sendPurchase(input: PurchaseInput, intent: string) {
  const decision = 'action' in input;
  const wire = decision ? input : {
    currency: input.currency,
    lines: input.lines.map(line => ({ ...line, amount: toExactMoneyString(line.amount, 'amount') })),
  };
  return collectionMutation(intent, intent_id => backendApi.post<{ request_id: string }>(
    decision ? `${path}/decisions` : path, { ...wire, intent_id },
    { headers: { 'Idempotency-Key': intent_id } },
  ));
}
