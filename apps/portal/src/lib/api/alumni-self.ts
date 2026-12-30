// J176, J181, J182: the signed-in graduate's own consent writes and reads.
// Backend: alumni-self-consent, alumni-own-registrations and
// alumni-event-feedback-grant controllers. The server decides authority.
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

export interface OwnRegistration {
  participant_id: string;
  event_id: string;
  event_name: string;
  event_date: string;
}

export async function listOwnRegistrations(organizationId: string): Promise<OwnRegistration[]> {
  const { data } = await backendApi.get<{ data: OwnRegistration[] }>('/alumni/me/event-registrations', {
    params: { organization_id: organizationId },
  });
  return data.data;
}

export interface FeedbackGrantChoice {
  organization_id: string;
  participant_id: string;
  audience: string;
  granted: boolean;
  expectedVersion: number;
  reason: string;
}

export async function chooseFeedbackGrant(
  eventId: string,
  choice: FeedbackGrantChoice,
  identity: AlumniMutationIdentity,
): Promise<void> {
  await backendApi.post(
    `/alumni/events/${encodeURIComponent(eventId)}/feedback-grant`,
    {
      ...choice,
      intentId: identity.intentId,
      evidenceRef: 'participant-screen-choice',
      provenance: 'participant',
    },
    headers(identity),
  );
}

export async function readFeedbackGrant(
  eventId: string,
  organizationId: string,
  participantId: string,
): Promise<{ version: number; audience: string }> {
  const { data } = await backendApi.get<{ version: number; audience: string }>(
    `/alumni/events/${encodeURIComponent(eventId)}/feedback-grant`,
    { params: { organization_id: organizationId, participant_id: participantId } },
  );
  return data;
}
