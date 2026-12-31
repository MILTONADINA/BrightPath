/** Feature 76 FR-014: the platform event-type catalogue routes. */
import { apiErrorCode } from '../step-up-signal';
import { backendApi } from '../backend-api-client';

const ROOT = '/platform/webhook-event-types';

export interface EventTypeSource {
  event_type: string;
  source_version: number;
  schema_version: string;
  payload_contract_ref: string;
  allowed_fields: string[];
  data_classes: string[];
  max_payload_bytes: number;
  state: 'draft' | 'reviewed' | 'revoked' | 'published';
  drafted_by_me: boolean;
}

export interface EventType {
  event_type: string;
  schema_version: string;
  payload_contract_ref: string;
  data_classes: string[];
  approved: boolean;
  state: 'withdrawn' | 'requested' | 'published' | 'unapproved';
  requested_by_me: boolean;
  withdrawal_reason: string | null;
  version: number;
}

export const requestWithdrawal = (event_type: string, reason: string) =>
  backendApi.post(`${ROOT}/withdrawal-requests`, { event_type, reason });

export const confirmWithdrawal = (event_type: string) =>
  backendApi.post(`${ROOT}/withdrawals`, { event_type });

export interface KeysetPage<T> {
  items: T[];
  next_cursor: string | null;
}

export interface EventTypeDraft {
  event_type: string;
  source_version: number;
  schema_version: string;
  payload_contract_ref: string;
  allowed_fields: string[];
  data_classes: string[];
  max_payload_bytes: number;
  valid_from: string;
  valid_until: string;
  provenance_ref: string;
  reason: string;
}

type SourceKey = Pick<EventTypeSource, 'event_type' | 'source_version'>;

async function page<T>(url: string, after: string | null): Promise<KeysetPage<T>> {
  const { data } = await backendApi.get<KeysetPage<T>>(url, {
    params: { limit: 25, ...(after ? { after } : {}) },
  });
  return data;
}

export const fetchEventTypeSources = (after: string | null) =>
  page<EventTypeSource>(`${ROOT}/sources`, after);

export const fetchEventTypes = (after: string | null) => page<EventType>(ROOT, after);

export const draftEventType = (body: EventTypeDraft) => backendApi.post(`${ROOT}/sources`, body);

export const decideEventType = (
  key: SourceKey,
  decision: 'reviewed' | 'revoked',
  review_ref: string,
  reason: string,
) =>
  backendApi.post(`${ROOT}/sources/decisions`, {
    event_type: key.event_type,
    source_version: key.source_version,
    decision,
    review_ref,
    reason,
  });

export const publishEventType = (key: SourceKey) =>
  backendApi.post(`${ROOT}/sources/publications`, {
    event_type: key.event_type,
    source_version: key.source_version,
  });

const REFUSALS: Readonly<Record<string, string>> = {
  'RELEASE.OPERATION.DISABLED': "This is not available in your school's release.",
  CATALOGUE_SEPARATION_REQUIRED: 'A different operator must approve a draft.',
  CATALOGUE_REVIEWER_REQUIRED: 'Both people must hold live platform operator access.',
  CATALOGUE_SOURCE_VERSION_CONFLICT: 'That version already exists with other content.',
  CATALOGUE_SOURCE_DECISION_CONFLICT: 'This draft already has that decision.',
  CATALOGUE_PROJECTION_CONFLICT: 'This event type is already published.',
  CATALOGUE_PUBLISHED_SOURCE_NOT_REVOCABLE: 'A published event type cannot be rejected.',
};

export const eventTypeError = (error: unknown): string =>
  REFUSALS[apiErrorCode(error) ?? ''] ?? 'The change was not confirmed. Reload the list and try again.';
