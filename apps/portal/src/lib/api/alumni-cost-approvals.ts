/**
 * Feature 47 FR-007 (J174): cost-owner approval receipts. Thin client over
 * backend/src/alumni/governed-policies/cost-approval.controller.ts. The school
 * and the person come from the session; they are never sent.
 */
import { backendApi } from './backendApi';

export const COST_PURPOSES = ['NEWSLETTER', 'EVENT_REMINDER', 'EMERGENCY', 'FUNDRAISING'] as const;
export const COST_CHANNELS = ['SMS', 'WHATSAPP'] as const;

const PATH = '/alumni/cost-owner-approvals';
const PAGE_LIMIT = 100;
/** Pages read before the screen stops and withholds decisions. */
const MAX_PAGES = 20;

export interface CostReceipt {
  id: string;
  operation: 'COST_REQUEST' | 'COST_APPROVE' | 'COST_REVOKE';
  version: number;
  values: {
    purpose?: string;
    channel?: string;
    budgetReference?: string;
    amountMinor?: string;
    currency?: string;
    expiresAt?: string | null;
    requestId?: string;
  };
  reason: string;
  evidenceRef: string;
  provenance: string;
  createdAt: string;
}

export interface Evidence {
  intentId: string;
  reason: string;
  evidenceRef: string;
  provenance: string;
}

export interface CostRequestBody extends Evidence {
  purpose: string;
  channel: string;
  budgetReference: string;
  amountMinor: string;
  currency: string;
  expiresAt: string | null;
}

interface CostPage {
  data: CostReceipt[];
  nextCursor: string | null;
}

/** The server pages by id, so the latest decision is known only after every page. */
export async function fetchCostHistory(): Promise<{ receipts: CostReceipt[]; complete: boolean }> {
  const receipts: CostReceipt[] = [];
  let after: string | null = null;
  for (let page = 0; page < MAX_PAGES; page += 1) {
    const params: Record<string, string | number> = { limit: PAGE_LIMIT, ...(after ? { after } : {}) };
    const body: CostPage = (await backendApi.get<CostPage>(PATH, { params })).data;
    if (!Array.isArray(body?.data)) throw new Error('Unreadable cost approval page');
    receipts.push(...body.data);
    after = body.nextCursor;
    if (!after) return { receipts, complete: true };
  }
  return { receipts, complete: false };
}

export async function requestCostApproval(body: CostRequestBody): Promise<void> {
  await backendApi.post(PATH, body);
}

export async function approveCostRequest(
  requestId: string,
  body: Evidence & { expectedVersion: number },
): Promise<void> {
  await backendApi.post(`${PATH}/${encodeURIComponent(requestId)}/approve`, body);
}

export async function revokeCostApproval(
  body: Evidence & { expectedVersion: number; purpose: string; channel: string },
): Promise<void> {
  await backendApi.post(`${PATH}/revocations`, body);
}
