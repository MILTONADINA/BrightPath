// J181, J182: the signed-in graduate's own consent writes and reads.
// Backend: alumni-self-consent and alumni-self-visibility controllers. The server decides authority.
import { backendApi } from './backendApi';
import type { AlumniMutationIdentity } from './alumni-onboarding';
import {
  normaliseGrantStates,
  type AlumniConsentAudience,
  type AlumniConsentField,
  type AlumniConsentGrantStates,
  type AlumniConsentPurpose,
} from './alumni-consent';

const headers = (identity: AlumniMutationIdentity) => ({
  headers: { 'Idempotency-Key': identity.idempotencyKey },
});

export async function getOwnConsent(): Promise<AlumniConsentGrantStates> {
  const { data } = await backendApi.get<unknown>('/alumni/me/profile');
  return normaliseGrantStates(data, '');
}

export interface ConsentWindow {
  audience: AlumniConsentAudience;
  window_start: string;
  window_end: string;
}

export async function putOwnGrant(
  purpose: AlumniConsentPurpose,
  body: ConsentWindow & { expected_version: number },
  identity: AlumniMutationIdentity,
): Promise<void> {
  await backendApi.put(
    `/alumni/me/grants/${purpose}`,
    { intent_id: identity.intentId, ...body },
    headers(identity),
  );
}

export async function revokeOwnGrant(
  purpose: AlumniConsentPurpose,
  expectedVersion: number,
  identity: AlumniMutationIdentity,
): Promise<void> {
  await backendApi.delete(`/alumni/me/grants/${purpose}`, {
    ...headers(identity),
    data: { intent_id: identity.intentId, expected_version: expectedVersion },
  });
}

export async function putOwnVisibility(
  field: AlumniConsentField,
  body: ConsentWindow & { purpose: AlumniConsentPurpose; expected_version: number },
  identity: AlumniMutationIdentity,
): Promise<{ version: number }> {
  const { data } = await backendApi.put<{ version: number }>(
    `/alumni/me/visibility/${field}`,
    { intent_id: identity.intentId, ...body },
    headers(identity),
  );
  return data;
}

export async function revokeOwnVisibility(
  field: AlumniConsentField,
  body: { purpose: AlumniConsentPurpose; audience: AlumniConsentAudience; expected_version: number },
  identity: AlumniMutationIdentity,
): Promise<{ version: number }> {
  const { data } = await backendApi.delete<{ version: number }>(`/alumni/me/visibility/${field}`, {
    ...headers(identity),
    data: { intent_id: identity.intentId, ...body },
  });
  return data;
}

export interface OwnVisibilityGrant {
  field: AlumniConsentField;
  purpose: AlumniConsentPurpose;
  audience: AlumniConsentAudience;
  state: 'GRANTED' | 'WITHDRAWN' | 'EXPIRED' | 'NONE';
  version: number;
  window_end: string | null;
}

/** The latest version of each of the graduate's own field visibility grants. */
export async function listOwnVisibility(): Promise<OwnVisibilityGrant[]> {
  const { data } = await backendApi.get<{ data: OwnVisibilityGrant[] }>('/alumni/me/visibility');
  // A body without the list is a failed read, never "nothing is shown".
  if (!Array.isArray(data?.data)) throw new Error('Visibility could not be read');
  return data.data;
}
