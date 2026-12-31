import { backendApi } from '@/lib/api/backendApi';
import { collectionMutation, collectionRead } from '../collection/collection-online-only';

export interface PurchaseLine {
  supplier_id: string;
  description: string;
  amount: string;
  quantity: number;
}
export const actionNames = {
  APPROVE: 'Approve request', REJECT: 'Reject request', WITHDRAW: 'Withdraw request',
  ISSUE: 'Issue order', RECEIVE: 'Confirm full delivery',
  CANCEL_REQUEST: 'Request cancellation', CANCEL: 'Confirm cancellation',
};
export interface Board {
  preparer: boolean;
  suppliers: { id: string; name: string }[];
  currencies: string[];
  currencyOptions: string[];
  proposals: { id: string; currency: string; reason: string; canPublish: boolean }[];
  next_cursor: string | null;
  supplierCursor: string | null;
  policyCursor: string | null;
  requests: {
    request_id: string;
    reviewed_lines: number;
    order_id?: string;
    number?: number;
    actions: (keyof typeof actionNames)[];
    currency: string;
    status: string;
    reason?: string;
    total: string;
    lines: (PurchaseLine & { supplier_name: string })[];
  }[];
}
export interface Details { name: string; tax_id: string; payment_terms: string }
export interface Supplier extends Details {
  id: string; revision: number; status: string; canApprove: boolean; reason: string; current_name?: string;
}
export interface Suppliers { preparer: boolean; suppliers: Supplier[]; next_cursor: string | null }
export type PurchaseInput = { currency: string; lines: PurchaseLine[] } |
  { request_id: string; reviewed_lines: number; order_id?: string; action: keyof typeof actionNames; reason: string } |
  { action: 'PROPOSE'; currency: string; reason: string } |
  { action: 'PUBLISH'; proposal_id: string; reason: string };
export type SupplierInput = ({ action: 'CREATE'; reason: string } & Details) |
  ({ supplier_id: string; revision: number; reason: string } & ({ action: 'APPROVE' | 'END' } | ({ action: 'CORRECT' } & Details)));

export const purchasePath = '/finance/purchases';
export const supplierPath = '/finance/suppliers';
export async function readPage<T>(path: string, params: Record<string, string | undefined>) {
  const { data } = await collectionRead(() => backendApi.get<T>(path, { params }));
  return data;
}

export function sendAct(path: string, input: object, intent: string) {
  return collectionMutation(intent, intent_id => backendApi.post(
    path, { ...input, intent_id }, { headers: { 'Idempotency-Key': intent_id } },
  ));
}
