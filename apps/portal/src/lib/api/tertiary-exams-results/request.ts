/**
 * Request wrapper for feature 87 staff calls. Every effectful call carries the
 * caller's stable intent id twice: as the DTO `intent_id` the backend services
 * replay on, and as the platform `Idempotency-Key` header. The caller keeps the
 * same intent id across retries of one user intent and mints a new one only
 * after success, so a retry never duplicates a mark, approval or publication.
 *
 * A denied (401/403) answer purges cached exam views: a revoked principal must
 * not keep reading stale exam data (FR-021, purge_on: revocation).
 */
import { backendApi } from '../backendApi';
import { purgeTertiaryExamViewCache } from '@/lib/tertiary-exams-cache/view-cache';
import { toTertiaryExamError } from './errors';

export function newTertiaryExamIntentId(): string {
  return crypto.randomUUID();
}

function fail(error: unknown): never {
  const mapped = toTertiaryExamError(error);
  if (mapped.kind === 'denied') purgeTertiaryExamViewCache('revocation');
  throw mapped;
}

export async function examPost<T>(
  path: string,
  intentId: string,
  body: object,
): Promise<T> {
  try {
    const { data } = await backendApi.post<T>(
      path,
      { ...body, intent_id: intentId },
      { headers: { 'Idempotency-Key': intentId } },
    );
    return data;
  } catch (error) {
    return fail(error);
  }
}

export async function examGet<T>(
  path: string,
  params?: Record<string, string | number>,
): Promise<T> {
  try {
    const { data } = await backendApi.get<T>(path, { params });
    return data;
  } catch (error) {
    return fail(error);
  }
}

/** Path segments are UUIDs or closed catalogue values; encode defensively. */
export function seg(value: string): string {
  return encodeURIComponent(value);
}
