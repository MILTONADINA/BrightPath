/**
 * Feature 96 FR-013: a school's cohort-to-section links,
 * /enrolment/schools/{school}/cohort-section-links, one keyset page at a time.
 */
import { backendApi } from '@/lib/api/backend-api-client';
import { unwrapEnvelope, type VersionPage } from './academic-versions';

export interface SectionLink {
  id: string;
  cohort_version_id: string;
  cohort_name: string | null;
  class_section_name: string | null;
  status: 'draft' | 'published' | 'superseded';
  drafted_by: string;
  /** The newest draft of its cohort version: the only one the server publishes. */
  publishable: boolean;
  ended_at?: string | null;
  ended_by_name?: string | null;
  end_reason?: string | null;
}

export interface SectionOption {
  id: string;
  name: string;
  class_name: string | null;
}

export const linksPath = (school: string) =>
  `/enrolment/schools/${encodeURIComponent(school)}/cohort-section-links`;

export async function fetchSectionLinks(school: string, cursor?: string) {
  const { data } = await backendApi.get(linksPath(school), { params: cursor ? { cursor } : {} });
  return unwrapEnvelope<VersionPage<SectionLink>>(data);
}

export async function fetchSectionOptions(school: string, cohortId: string, cursor?: string) {
  const params = { cohort_version_id: cohortId, ...(cursor ? { cursor } : {}) };
  const { data } = await backendApi.get(`${linksPath(school)}/section-options`, { params });
  return unwrapEnvelope<VersionPage<SectionOption>>(data);
}
