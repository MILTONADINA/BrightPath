/**
 * Student thesis reads (feature 77: FR-032). Mirrors
 * backend/src/university/dto/university-research-own-projects.dto.ts. The
 * submission itself is in research-examination.ts.
 */
import { backendApi } from '../backendApi';
import { assertRowCeiling } from '@/lib/api/bounded-rows';

export interface OwnResearchProject {
  id: string;
  title: string;
}

interface OwnResearchProjectPage {
  items: OwnResearchProject[];
  next_cursor: string | null;
}

/** Every page of the caller's own projects (server pages are at most 100). */
export async function fetchOwnResearchProjects(): Promise<OwnResearchProject[]> {
  const projects: OwnResearchProject[] = [];
  let cursor: string | null = null;
  do {
    const response: { data: OwnResearchProjectPage } = await backendApi.get<OwnResearchProjectPage>(
      '/university/research/own/projects',
      { params: { limit: 100, ...(cursor ? { cursor } : {}) } },
    );
    assertRowCeiling('Your research projects', projects.length, response.data.items.length);
    projects.push(...response.data.items);
    cursor = response.data.next_cursor;
  } while (cursor);
  return projects;
}

/** SHA-256 hex of the exact bytes, computed on this device. */
export async function fileDigest(file: File): Promise<string> {
  const hash = await crypto.subtle.digest('SHA-256', new Uint8Array(await file.arrayBuffer()));
  return Array.from(new Uint8Array(hash), (byte) => byte.toString(16).padStart(2, '0')).join('');
}
