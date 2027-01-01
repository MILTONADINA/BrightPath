/** Feature 89 FR-021 (J086): which class section a course offering is taught in. */
import { backendApi } from './backendApi';

export interface OfferingSectionMapping {
  id: string;
  offering_label: string;
  class_section_name: string;
  confirmed_at: string | null;
}

export interface MappingChoice {
  id: string;
  label: string;
}

export interface KeysetPage<T> {
  items: T[];
  next_cursor: string | null;
}

const base = (organizationId: string) =>
  `/tertiary/offering-section-mappings/schools/${encodeURIComponent(organizationId)}`;

async function page<T>(path: string, cursor: string | null): Promise<KeysetPage<T>> {
  const { data } = await backendApi.get(path, { params: cursor ? { cursor } : {} });
  return data;
}

export const listMappings = (organizationId: string, cursor: string | null) =>
  page<OfferingSectionMapping>(base(organizationId), cursor);

export const listMappableOfferings = (organizationId: string, cursor: string | null) =>
  page<MappingChoice>(`${base(organizationId)}/offerings`, cursor);

export const listMappableSections = (organizationId: string, cursor: string | null) =>
  page<MappingChoice>(`${base(organizationId)}/class-sections`, cursor);

export async function createMapping(request: {
  organization_id: string;
  intent_id: string;
  offering_id: string;
  class_section_id: string;
}): Promise<void> {
  const { organization_id, ...body } = request;
  await backendApi.post(base(organization_id), body);
}

export async function endMapping(request: { id: string; organization_id: string; intent_id: string }): Promise<void> {
  const { id, organization_id, intent_id } = request;
  await backendApi.post(`${base(organization_id)}/${encodeURIComponent(id)}/end`, { intent_id });
}
