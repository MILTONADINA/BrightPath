/**
 * Feature 01 FR-022 (BP-GRADE-PUBLICATION-LIST-001):
 * GET /academic-publication/grades/awaiting-publication — the approved, not yet
 * published grade versions of the caller's school (keyset, limit <= 100). The
 * server derives the school from the session.
 */
import { backendApi } from '../backendApi';
import type { GradeVersionView } from './grade-publication';

export interface AwaitingPublicationRow {
  assessment_name: string | null;
  subject_name: string | null;
  learner_name: string | null;
  version: GradeVersionView;
}

export interface AwaitingPublicationPage {
  items: AwaitingPublicationRow[];
  pagination: 'LIVE_KEYSET';
  next_cursor: string | null;
}

export async function listAwaitingPublication(params: {
  cursor?: string | null;
  limit: number;
}): Promise<AwaitingPublicationPage> {
  const { data } = await backendApi.get<AwaitingPublicationPage>(
    '/academic-publication/grades/awaiting-publication',
    { params: { ...(params.cursor ? { cursor: params.cursor } : {}), limit: params.limit } },
  );
  // A body that is not a page is a failed read, never an empty list.
  if (!Array.isArray(data?.items)) throw new Error('Malformed awaiting-publication page');
  return data;
}
