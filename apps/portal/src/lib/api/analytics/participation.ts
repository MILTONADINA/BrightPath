import { backendApi } from '../backendApi';

/**
 * Participation indicators (feature 63, FR-001, FR-003, US-63.1). An indicator
 * is a named, versioned raw count with a source-completeness block. It is
 * never a quality score, rank or percentile. NO_DATA has a null value, never
 * zero. Online-only: nothing here is cached for offline use (FR-012).
 */
export type ParticipationIndicatorStatus = 'COMPLETE' | 'PARTIAL' | 'NO_DATA';

export interface ParticipationCompleteness {
  present: string[];
  missing: string[];
  stale: string[];
}

export interface ParticipationIndicatorRow {
  valueId: string;
  studentId: string;
  definitionId: string;
  version: number;
  /** Null when no source has data (NO_DATA). Never zero for missing data. */
  value: number | null;
  status: ParticipationIndicatorStatus;
  windowStart: string;
  windowEnd: string;
  completeness: ParticipationCompleteness;
}

export interface ParticipationIndicatorPage {
  rows: ParticipationIndicatorRow[];
  nextCursor: string | null;
}

export interface ParticipationIndicatorQuery {
  /** Class section id the teacher is assigned to. */
  classId: string;
  /** Approved indicator definition id (the backend requires it). */
  definitionId: string;
  /** ISO date-time window start. */
  from: string;
  /** ISO date-time window end. */
  to: string;
  limit?: number;
  cursor?: string | null;
}

/** GET /analytics/participation/indicators (page <= 100, keyset cursor). */
export async function fetchParticipationIndicators(
  query: ParticipationIndicatorQuery,
): Promise<ParticipationIndicatorPage> {
  const { data } = await backendApi.get<ParticipationIndicatorPage>(
    '/analytics/participation/indicators',
    {
      params: {
        classId: query.classId,
        definitionId: query.definitionId,
        from: query.from,
        to: query.to,
        limit: Math.min(Math.max(query.limit ?? 50, 1), 100),
        ...(query.cursor ? { cursor: query.cursor } : {}),
      },
    },
  );
  return { rows: Array.isArray(data?.rows) ? data.rows : [], nextCursor: data?.nextCursor ?? null };
}

/**
 * POST /analytics/participation/indicators/:valueId/contests with
 * `{ intent_id, reason }`. The caller creates the intent once per contest and
 * it is also sent as the Idempotency-Key, so a retry never records twice.
 * A contest never changes marks or attendance.
 */
export async function contestParticipationIndicator(
  valueId: string,
  reason: string,
  intentId: string,
): Promise<{ contestId: string }> {
  const { data } = await backendApi.post<{ contestId: string }>(
    `/analytics/participation/indicators/${valueId}/contests`,
    { intent_id: intentId, reason },
    { headers: { 'Idempotency-Key': intentId } },
  );
  return data;
}

type ErrorBody = { code?: unknown; error?: { code?: unknown } };

/**
 * HTTP status and domain code of a failed backend call, when present. The
 * code is read from the body or from the response envelope's `error` block.
 */
export function participationErrorOf(error: unknown): { status?: number; code?: string } {
  const response = (error as { response?: { status?: number; data?: ErrorBody } } | null)?.response;
  const code = response?.data?.code ?? response?.data?.error?.code;
  return {
    status: typeof response?.status === 'number' ? response.status : undefined,
    code: typeof code === 'string' ? code : undefined,
  };
}
