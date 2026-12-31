/** Feature 09 (FR-015): purpose-bound recipient relationships. */
import { backendApi } from '@/lib/api/backendApi';

export const RECIPIENT_LINK_PURPOSES = [
  { value: 'guardian_messaging', label: 'Guardian messaging' },
  { value: 'payer_notices', label: 'Payer notices' },
  { value: 'pickup_coordination', label: 'Pickup coordination' },
  { value: 'emergency_contact', label: 'Emergency contact' },
] as const;
export type RecipientLinkPurpose = (typeof RECIPIENT_LINK_PURPOSES)[number]['value'];

export interface RecipientLinkValues {
  intent_id: string;
  learner_ref: string;
  person_ref: string;
  purpose: RecipientLinkPurpose;
  effective_from: string;
}

export async function establishRecipientLink(values: RecipientLinkValues) {
  await backendApi.post('/communication/recipient-links', values,
    { headers: { 'Idempotency-Key': values.intent_id } });
}
