/**
 * Feature 91 FR-023: accommodation requests. Every call is a NestJS operation
 * published in backend/openapi.json. Only `readRequest` returns a reason.
 */
import { backendApi } from '@/lib/backend-api';
import { unwrapEnvelope } from './academic-versions';

export interface Page<T> {
  data: T[];
  pagination: 'LIVE_KEYSET';
  meta: { limit: number; hasMore: boolean; nextCursor: string | null };
}
export interface AccommodationRequest {
  id: string;
  student_name: string;
  unit_key: string;
  accommodation_key: string;
  approved: boolean;
  entered_by_you: boolean;
  created_at: string;
}
export interface AccommodationRequestDetail extends AccommodationRequest {
  reason: string;
}
export interface LearnerChoice {
  id: string;
  admission_number: string;
  name: string;
}
export interface UnitChoice {
  id: string;
  unit_key: string;
  version_no: number;
  adjustments: Array<{ key: string; component: string; evidence_form: string }>;
}
export interface ApprovedAdjustment {
  id: string;
  accommodation_key: string;
}
export interface NewAccommodationRequest {
  organization_id: string;
  student_id: string;
  unit_version_id: string;
  accommodation_key: string;
  reason: string;
  intent_id: string;
}

const REQUESTS = '/tvet/accommodation-requests';

/** One intent per open form: a retry sends it again and records nothing twice. */
export const newAccommodationIntentId = (): string => crypto.randomUUID();

async function read<T>(url: string, params: Record<string, string>): Promise<T> {
  const { data } = await backendApi.get(url, { params });
  return unwrapEnvelope<T>(data);
}

const after = (cursor?: string): Record<string, string> => (cursor ? { cursor } : {});

export const listRequests = (school: string, cursor?: string) =>
  read<Page<AccommodationRequest>>(REQUESTS, { organization_id: school, ...after(cursor) });

export const readRequest = (school: string, id: string) =>
  read<AccommodationRequestDetail>(`${REQUESTS}/${encodeURIComponent(id)}`, {
    organization_id: school,
  });

export const listLearnerChoices = (school: string, search: string) =>
  read<Page<LearnerChoice>>('/tvet/accommodation-choices/learners', {
    organization_id: school,
    ...(search ? { search } : {}),
  });

export const listUnitChoices = (school: string, cursor?: string) =>
  read<Page<UnitChoice>>('/tvet/accommodation-choices/unit-versions', {
    organization_id: school,
    ...after(cursor),
  });

export const listAssignedAdjustments = (school: string, attemptId: string) =>
  read<{ data: ApprovedAdjustment[] }>('/tvet/accommodation-assigned', {
    organization_id: school,
    attempt_id: attemptId,
  });

export async function enterRequest(body: NewAccommodationRequest) {
  await backendApi.post(REQUESTS, body, { headers: { 'Idempotency-Key': body.intent_id } });
}

export async function approveRequest(
  id: string,
  body: { organization_id: string; approval_reference: string; intent_id: string }
) {
  await backendApi.post(`${REQUESTS}/${encodeURIComponent(id)}/approval`, body, {
    headers: { 'Idempotency-Key': body.intent_id },
  });
}
