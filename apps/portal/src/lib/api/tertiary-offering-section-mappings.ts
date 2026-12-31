/** Feature 89 FR-021 (J086): which class section a course offering is taught in. */
import { backendApi } from './backendApi';

export interface OfferingSectionMapping {
  id: string;
  offering_label: string;
  class_section_name: string;
}

export interface MappingChoice {
  id: string;
  label: string;
}

export interface KeysetPage<T> {
  items: T[];
  next_cursor: string | null;
}

const BASE = '/tertiary/offering-section-mappings';

async function page<T>(path: string, organizationId: string, cursor: string | null): Promise<KeysetPage<T>> {
  const { data } = await backendApi.get(path, {
    params: { organization_id: organizationId, ...(cursor ? { cursor } : {}) },
  });
  return data;
}

export const listMappings = (organizationId: string, cursor: string | null) =>
  page<OfferingSectionMapping>(BASE, organizationId, cursor);

export const listMappableOfferings = (organizationId: string, cursor: string | null) =>
  page<MappingChoice>(`${BASE}/offerings`, organizationId, cursor);

export const listMappableSections = (organizationId: string, cursor: string | null) =>
  page<MappingChoice>(`${BASE}/class-sections`, organizationId, cursor);

export async function createMapping(request: {
  organization_id: string;
  intent_id: string;
  offering_id: string;
  class_section_id: string;
}): Promise<void> {
  await backendApi.post(BASE, request);
}

export async function endMapping(request: { id: string; organization_id: string; intent_id: string }): Promise<void> {
  const { id, ...body } = request;
  await backendApi.post(`${BASE}/${encodeURIComponent(id)}/end`, body);
}
