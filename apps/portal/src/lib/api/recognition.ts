import { backendApi } from './backendApi';

/**
 * Recognition audience reads (feature 63, FR-010, FR-011, US-63.3). Staff see
 * a learner's recognition only under the read or read_assigned capability;
 * the server filters by audience and never accepts a tenant, school or
 * audience list from the client. A corrected award is a new version that
 * supersedes the prior one; the prior version is kept. There is no ranking,
 * streak or leaderboard field. Online-only: nothing is cached for offline use.
 */
export interface RecognitionAward {
  awardId: string;
  definitionId: string;
  /** Text alternative of the badge from the approved definition. */
  altText: string | null;
  versionNo: number;
  corrected: boolean;
  /** The award version this one corrects, when it is a correction. */
  supersedesId: string | null;
  /** Not sent by the server yet (open question O-63-R6-5); shown when present. */
  criterionDescription?: string | null;
}

export interface RecognitionAwardPage {
  items: RecognitionAward[];
  limit: number;
  hasMore: boolean;
  nextCursor: string | null;
}

/** GET /recognition/students/:studentId (page <= 100, opaque forward cursor). */
export async function fetchStudentRecognition(
  studentId: string,
  options: { after?: string | null; limit?: number } = {},
): Promise<RecognitionAwardPage> {
  const { data } = await backendApi.get<RecognitionAwardPage>(
    `/recognition/students/${studentId}`,
    {
      params: {
        limit: Math.min(Math.max(options.limit ?? 25, 1), 100),
        ...(options.after ? { after: options.after } : {}),
      },
    },
  );
  return {
    items: Array.isArray(data?.items) ? data.items : [],
    limit: data?.limit ?? 25,
    hasMore: data?.hasMore === true,
    nextCursor: data?.nextCursor ?? null,
  };
}

/**
 * The version chain of one award, newest first, built from loaded awards by
 * following `supersedesId`. Awards the page has not loaded are not invented.
 */
export function recognitionVersionChain(
  award: RecognitionAward,
  loaded: readonly RecognitionAward[],
): RecognitionAward[] {
  const byId = new Map(loaded.map((item) => [item.awardId, item]));
  const chain: RecognitionAward[] = [award];
  const seen = new Set([award.awardId]);
  let next = award.supersedesId ? byId.get(award.supersedesId) : undefined;
  while (next && !seen.has(next.awardId)) {
    chain.push(next);
    seen.add(next.awardId);
    next = next.supersedesId ? byId.get(next.supersedesId) : undefined;
  }
  return chain;
}
