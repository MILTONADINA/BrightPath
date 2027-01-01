/** Feature 09 (J009): purpose-bound audience drafts and published versions. */
import { backendApi } from '@/lib/api/backendApi';
import type { SchoolPage } from './school-lifecycle';

export const AUDIENCE_PURPOSES = [
  { value: 'guardian_messaging', label: 'Guardian messaging' },
  { value: 'payer_notices', label: 'Payer notices' },
  { value: 'pickup_coordination', label: 'Pickup coordination' },
] as const;
export type AudiencePurpose = (typeof AUDIENCE_PURPOSES)[number]['value'];

export interface AudienceVersion {
  id: string;
  version: number;
  purpose: string;
  locale: string;
  reason?: string;
  publish_reason?: string;
  in_force?: boolean;
  created_at: string;
}

export interface AudienceCandidate {
  relationship_id: string;
  guardian_name: string;
  learner_name: string;
}

export interface AudienceDraftValues {
  conversation_id: string;
  purpose: AudiencePurpose;
  locale: string;
  member_relationship_ids: string[];
  reason: string;
  /** The published version in force that this draft replaces. */
  supersedes_audience_id?: string;
}

const BASE = '/communication/audiences';

export async function fetchAudiences(
  kind: 'drafts' | 'published',
  organizationId: string,
  after?: string
) {
  const { data } = await backendApi.get<SchoolPage<AudienceVersion>>(
    kind === 'drafts' ? `${BASE}/drafts` : BASE,
    { params: { organization_id: organizationId, cursor: after, limit: 25 } }
  );
  return data;
}

export async function fetchAudienceCandidates(
  organizationId: string,
  purpose: AudiencePurpose,
  after?: string
) {
  const { data } = await backendApi.get<SchoolPage<AudienceCandidate>>(
    `${BASE}/member-candidates`,
    { params: { organization_id: organizationId, purpose, cursor: after, limit: 50 } }
  );
  return data;
}

export async function draftAudience(
  organizationId: string,
  values: AudienceDraftValues,
  intentId: string
) {
  await backendApi.post(
    `${BASE}/drafts`,
    { ...values, organization_id: organizationId, intent_id: intentId },
    { headers: { 'Idempotency-Key': intentId } }
  );
}

export async function publishAudience(
  organizationId: string,
  draftId: string,
  reason: string,
  intentId: string
) {
  await backendApi.post(
    `${BASE}/drafts/${encodeURIComponent(draftId)}/publish`,
    { organization_id: organizationId, reason, intent_id: intentId },
    { headers: { 'Idempotency-Key': intentId } }
  );
}

export interface AudienceConversation {
  id: string;
  title: string | null;
  member_count: number;
}

export async function fetchAudienceConversations(organizationId: string, after?: string) {
  const { data } = await backendApi.get<SchoolPage<AudienceConversation>>(
    '/communication/audiences/conversation-candidates',
    { params: { organization_id: organizationId, limit: 25, ...(after ? { cursor: after } : {}) } }
  );
  return data;
}
