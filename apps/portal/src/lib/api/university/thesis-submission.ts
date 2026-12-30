/**
 * Student thesis submission (feature 77: FR-011, FR-032). Mirrors
 * backend/src/university/dto/university-research-own-projects.dto.ts and
 * university-research-submission.dto.ts.
 */
import { backendApi } from '../backendApi';

export interface OwnResearchProject {
  id: string;
  title: string;
}

interface OwnResearchProjectPage {
  items: OwnResearchProject[];
  next_cursor: string | null;
}

export interface ThesisSubmissionBody {
  projectId: string;
  content_digest: string;
}

export interface ThesisReceipt {
  id: string;
  project_id: string;
  version: number;
  receipt_id: string;
  created_at: string;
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
    projects.push(...response.data.items);
    cursor = response.data.next_cursor;
  } while (cursor);
  return projects;
}

export async function submitThesis(intentId: string, body: ThesisSubmissionBody): Promise<ThesisReceipt> {
  const response = await backendApi.post<ThesisReceipt>(
    `/university/research/${encodeURIComponent(body.projectId)}/submissions`,
    { intent_id: intentId, content_digest: body.content_digest },
    { headers: { 'Idempotency-Key': intentId } },
  );
  return response.data;
}

/** SHA-256 hex of the exact bytes, computed on this device. */
export async function fileDigest(file: File): Promise<string> {
  const hash = await crypto.subtle.digest('SHA-256', new Uint8Array(await file.arrayBuffer()));
  return Array.from(new Uint8Array(hash), (byte) => byte.toString(16).padStart(2, '0')).join('');
}
