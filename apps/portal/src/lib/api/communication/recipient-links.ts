/** Feature 09 (FR-015): purpose-bound recipient relationships. */
import { backendApi } from '@/lib/api/backendApi';
import type { SchoolPage } from './school-lifecycle';

export const RECIPIENT_LINK_PURPOSES = [
  { value: 'guardian_messaging', label: 'Guardian messaging' },
  { value: 'payer_notices', label: 'Payer notices' },
  { value: 'pickup_coordination', label: 'Pickup coordination' },
  { value: 'emergency_contact', label: 'Emergency contact' },
] as const;
export type RecipientLinkPurpose = (typeof RECIPIENT_LINK_PURPOSES)[number]['value'];

export interface RecipientLinkValues {
  intent_id: string;
  organization_id: string;
  learner_ref: string;
  person_ref: string;
  purpose: RecipientLinkPurpose;
  effective_from: string;
}

export async function establishRecipientLink(values: RecipientLinkValues) {
  await backendApi.post('/communication/recipient-links', values, {
    headers: { 'Idempotency-Key': values.intent_id },
  });
}

export interface LearnerCandidate {
  id: string;
  name: string;
  admission_number: string;
}

export async function fetchRecipientLearners(organizationId: string, search: string) {
  const { data } = await backendApi.get<{ items: LearnerCandidate[]; total: number }>(
    '/communication/recipient-links/learner-candidates',
    { params: { organization_id: organizationId, limit: 100, ...(search ? { search } : {}) } }
  );
  return data;
}

export async function fetchRecipientGuardians(learnerId: string) {
  const { data } = await backendApi.get<{ items: { id: string; name: string }[] }>(
    '/communication/recipient-links/guardian-candidates',
    { params: { learner_ref: learnerId } }
  );
  return data.items;
}

export interface RecipientLink {
  id: string;
  learner_name: string;
  guardian_name: string;
  purpose: RecipientLinkPurpose;
  state: 'established' | 'narrowed' | 'disputed' | 'revoked';
  effective_from: string;
  effective_to: string | null;
  version: number;
}

export async function fetchRecipientLinks(organizationId: string, after?: string) {
  const { data } = await backendApi.get<SchoolPage<RecipientLink>>(
    '/communication/recipient-links',
    {
      params: { organization_id: organizationId, limit: 25, ...(after ? { cursor: after } : {}) },
    }
  );
  return data;
}

export type RecipientLinkAction = 'dispute' | 'narrow' | 'revoke';

export async function changeRecipientLink(
  linkId: string,
  values: {
    intent_id: string;
    organization_id: string;
    base_version: number;
    action: RecipientLinkAction;
    reason: string;
    effective_to?: string;
  }
) {
  await backendApi.patch(`/communication/recipient-links/${linkId}`, values, {
    headers: { 'Idempotency-Key': values.intent_id },
  });
}
