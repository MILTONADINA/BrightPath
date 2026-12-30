/**
 * The student's own research (feature 77 FR-011):
 *   - GET /university/research/mine  (keyset paged, max 100)
 *   - POST /university/research/:id/submissions
 */
import { backendApi } from '../backendApi';

export interface OwnResearchProject {
  id: string;
  title: string;
  status: string | null;
}
export interface OwnResearchProjectPage {
  items: OwnResearchProject[];
  next_cursor: string | null;
}
export interface ThesisSubmissionReceipt {
  version: number;
  receipt_id: string;
}

export async function fetchOwnResearchProjects(cursor: string | null): Promise<OwnResearchProjectPage> {
  const response = await backendApi.get<OwnResearchProjectPage>('/university/research/mine', {
    params: cursor ? { limit: 100, cursor } : { limit: 100 },
  });
  return response.data;
}

export async function submitThesis(
  projectId: string,
  body: { intent_id: string; content_digest: string },
): Promise<ThesisSubmissionReceipt> {
  const response = await backendApi.post<ThesisSubmissionReceipt>(
    `/university/research/${projectId}/submissions`,
    body,
  );
  return response.data;
}
