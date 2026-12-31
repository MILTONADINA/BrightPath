/**
 * University API - a school's research family activations (feature 77 FR-025 to
 * FR-029). Calls only the three published
 * /university/research-catalogue/{organizationId}/activations operations. Types
 * mirror backend/src/university/research-catalogue/dto/research-catalogue.dto.ts.
 * The caller keeps one intent id per distinct request, so a retry is one effect.
 */
import { backendApi } from '../backendApi';

/** Closed list: RESEARCH_FAMILY_CANDIDATES in research-authority.helper.ts. */
export const RESEARCH_FAMILIES = ['BP-RESEARCH-001', 'BP-TVET-COMPETENCY-001'] as const;
export type ResearchFamily = (typeof RESEARCH_FAMILIES)[number];

export const RESEARCH_FAMILY_LABELS: Record<ResearchFamily, string> = {
  'BP-RESEARCH-001': 'Research supervision',
  'BP-TVET-COMPETENCY-001': 'TVET competency research',
};

export const PROFILE_VERSION_MAX = 100;
export const CATALOGUE_REASON_MAX = 500;
export const ACTIVATIONS_PAGE_SIZE = 25;

export interface ResearchActivation {
  id: string;
  family: ResearchFamily;
  profile_version: string;
  activated_at: string;
  activated_by: string | null;
  reason: string | null;
  revoked_at: string | null;
  revoked_by: string | null;
  revoke_reason: string | null;
  live: boolean;
}

export interface ResearchActivationPage {
  items: ResearchActivation[];
  next_cursor: string | null;
}

const path = (schoolId: string) =>
  `/university/research-catalogue/${encodeURIComponent(schoolId)}/activations`;

const writeHeaders = (intentId: string) => ({ headers: { 'Idempotency-Key': intentId } });

export async function fetchResearchActivations(
  schoolId: string,
  cursor: string | null,
): Promise<ResearchActivationPage> {
  const response = await backendApi.get<ResearchActivationPage>(path(schoolId), {
    params: { limit: ACTIVATIONS_PAGE_SIZE, ...(cursor ? { cursor } : {}) },
  });
  return response.data;
}

export async function activateResearchFamily(
  schoolId: string,
  body: { family: ResearchFamily; profile_version: string; reason: string; intent_id: string },
): Promise<ResearchActivation> {
  const response = await backendApi.post<ResearchActivation>(path(schoolId), body, writeHeaders(body.intent_id));
  return response.data;
}

export async function withdrawResearchFamily(
  schoolId: string,
  activationId: string,
  body: { reason: string; intent_id: string },
): Promise<ResearchActivation> {
  const response = await backendApi.post<ResearchActivation>(
    `${path(schoolId)}/${encodeURIComponent(activationId)}/revoke`,
    body,
    writeHeaders(body.intent_id),
  );
  return response.data;
}
