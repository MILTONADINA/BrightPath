/** Feature 89 FR-021 (J086): drafting, publishing and confirming course offerings. */
import { backendApi } from './backendApi';
import type { KeysetPage, MappingChoice } from './tertiary-offering-section-mappings';

export interface OfferingDraft {
  id: string;
  label: string;
  revision: number;
  written_by_me: boolean;
}

export interface UnlinkedOffering extends MappingChoice {
  academic_year_id: string;
  semester: number;
}

export interface PendingMapping {
  id: string;
  offering_label: string;
  class_section_name: string;
}

const DRAFTS = '/university/course-offering-drafts';

async function page<T>(path: string, organizationId: string, cursor: string | null): Promise<KeysetPage<T>> {
  const { data } = await backendApi.get(path, {
    params: { organization_id: organizationId, ...(cursor ? { cursor } : {}) },
  });
  return data;
}

export const listOfferingDrafts = (org: string, cursor: string | null) => page<OfferingDraft>(DRAFTS, org, cursor);
export const listOfferableCourses = (org: string, cursor: string | null) =>
  page<MappingChoice>(`${DRAFTS}/courses`, org, cursor);
export const listOfferingYears = (org: string, cursor: string | null) =>
  page<MappingChoice>(`${DRAFTS}/academic-years`, org, cursor);
export const listUnlinkedOfferings = (org: string, cursor: string | null) =>
  page<UnlinkedOffering>(`${DRAFTS}/unlinked-offerings`, org, cursor);
export const listPendingMappings = (org: string, cursor: string | null) =>
  page<PendingMapping>(`${DRAFTS}/pending-mappings`, org, cursor);

export async function draftOffering(body: {
  organization_id: string;
  intent_id: string;
  university_course_id: string;
  academic_year_id: string;
  semester: number;
  target_offering_id?: string;
}): Promise<void> {
  await backendApi.post('/university/course-offerings', body);
}

export async function publishOfferingDraft(request: {
  id: string;
  organization_id: string;
  intent_id: string;
  expected_revision: number;
}): Promise<void> {
  const { id, ...body } = request;
  await backendApi.post(`${DRAFTS}/${encodeURIComponent(id)}/publish`, body);
}

export async function confirmMapping(request: {
  id: string;
  organization_id: string;
  intent_id: string;
}): Promise<void> {
  const { id, ...body } = request;
  await backendApi.post(`${DRAFTS}/mappings/${encodeURIComponent(id)}/confirm`, body);
}
