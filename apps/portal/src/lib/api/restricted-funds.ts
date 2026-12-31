// J175: the restricted fund catalogue. Backend: finance/restricted-funds.controller.ts.
import { backendApi } from './backendApi';
import type { AlumniMutationIdentity } from './alumni-onboarding';

export interface RestrictedFund {
  id: string;
  purpose_ref: string;
  currency: string;
  status: 'DRAFT' | 'ACTIVE' | 'CLOSED';
  version: number;
  created_by: string;
}

export interface RestrictedFundPage {
  data: RestrictedFund[];
  next_cursor: string | null;
}

const headers = (identity: AlumniMutationIdentity) => ({
  headers: { 'Idempotency-Key': identity.idempotencyKey },
});
const path = (id: string) => `/finance/restricted-funds/${encodeURIComponent(id)}`;

export async function listRestrictedFunds(organizationId: string, after?: string): Promise<RestrictedFundPage> {
  const { data } = await backendApi.get<RestrictedFundPage>('/finance/restricted-funds', {
    params: { organization_id: organizationId, limit: 25, ...(after ? { after } : {}) },
  });
  return data;
}

export async function draftRestrictedFund(
  body: { organization_id: string; purpose_ref: string; currency: string },
  identity: AlumniMutationIdentity,
): Promise<void> {
  await backendApi.post('/finance/restricted-funds', { intent_id: identity.intentId, ...body }, headers(identity));
}

export async function editRestrictedFund(
  id: string,
  body: { organization_id: string; expected_version: number; purpose_ref: string; currency: string },
  identity: AlumniMutationIdentity,
): Promise<void> {
  await backendApi.patch(path(id), body, headers(identity));
}

export async function moveRestrictedFund(
  id: string,
  action: 'approve' | 'close',
  body: { organization_id: string; expected_version: number },
  identity: AlumniMutationIdentity,
): Promise<void> {
  await backendApi.post(`${path(id)}/${action}`, body, headers(identity));
}
