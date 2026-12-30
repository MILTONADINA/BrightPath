/** Feature 55 GR-09: the kcse-results routes of backend/openapi.json. */
import { API_OPERATIONS } from '@brightpath/shared/api';
import { backendApi } from '@/lib/api/backendApi';

const relative = (path: string) => path.replace(/^\/api\/v1/, '');

export interface ExamResultContent {
  action: 'RECORD' | 'WITHDRAW';
  studentId: string;
  subjectId: string;
  year: number;
  meanScore: number | null;
  grade: string | null;
  points: number | null;
}

export interface ExamResultVersion {
  id: string;
  version: number;
  content: ExamResultContent;
  draftedBy: string;
  draftedAt: string;
  publishedAt: string | null;
}

export interface ExamResultPage {
  items: ExamResultVersion[];
  nextCursor: string | null;
}

export interface DraftExamResult {
  organizationId: string;
  action: 'RECORD' | 'WITHDRAW';
  studentId: string;
  subjectId: string;
  year: number;
  meanScore?: number;
  grade?: string;
  points?: number;
}

export async function listExamResults(
  organizationId: string,
  after?: string
): Promise<ExamResultPage> {
  const response = await backendApi.get<ExamResultPage>(
    relative(API_OPERATIONS.KcseResultsController_list.path),
    { params: { organizationId, limit: 50, ...(after ? { after } : {}) } }
  );
  return response.data;
}

export async function draftExamResult(body: DraftExamResult, intentId: string): Promise<void> {
  await backendApi.post(relative(API_OPERATIONS.KcseResultsController_draft.path), body, {
    headers: { 'Idempotency-Key': intentId },
  });
}

export async function publishExamResult(
  organizationId: string,
  draftId: string,
  intentId: string
): Promise<void> {
  const path = relative(API_OPERATIONS.KcseResultsController_publish.path).replace(
    '{draftId}',
    encodeURIComponent(draftId)
  );
  await backendApi.post(path, { organizationId }, { headers: { 'Idempotency-Key': intentId } });
}

export interface ExamDraftOptions {
  subjects: { id: string; name: string }[];
  data: { id: string; name: string; admission_number: string }[];
  meta: { nextCursor: string | null; hasMore: boolean };
}

export async function examDraftOptions(
  organizationId: string,
  after?: string
): Promise<ExamDraftOptions> {
  const response = await backendApi.get<ExamDraftOptions>(
    relative(API_OPERATIONS.KcseResultsController_draftOptions.path),
    { params: { organizationId, limit: 50, ...(after ? { after } : {}) } }
  );
  return response.data;
}
