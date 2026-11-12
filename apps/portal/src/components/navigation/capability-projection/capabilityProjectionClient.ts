/**
 * Feature 41 FR-009: fetch the caller's portal capability projection through
 * backendApi only (no Supabase, no generated-file edits).
 *
 * The answer is all-or-nothing: the admitted set is returned only when every
 * page was read, every page reports release_state ADMITTED and the final page
 * reports `complete: true`. Any failed page, malformed shape, cursor loop or
 * page-cap overflow returns an `unavailable` projection that admits NOTHING;
 * a partial set is never used, because it could render a truncated menu as
 * if it were the whole truth.
 *
 * A 200 with release_state AUTHORITY_UNAVAILABLE (no signed release profile,
 * ADR-007 Proposed) is mapped explicitly to the registered
 * RELEASE_AUTHORITY_UNAVAILABLE code; the lowercase `reason_code` is not an
 * outcome code and is never passed to outcomeFromCode.
 */
import {
  UX_OUTCOME_CODES,
  outcomeFromCode,
  outcomeFromResponse,
  type UxOutcome,
} from '@/components/states/view-state';
import type {
  CapabilityProjection,
  CapabilityProjectionWire,
  ProjectionFailure,
} from './capabilityProjection.types';
import { responseLikeFromError } from './responseFromError';

/** Relative to the backendApi base URL (/api/v1). */
export const CAPABILITY_PROJECTION_PATH = '/me/capabilities';
export const PORTAL_SURFACE = 'portal' as const;
/** The DTO maximum. */
export const PROJECTION_PAGE_LIMIT = 100;
/** Bound on pages walked; more than this fails closed as incomplete. */
export const PROJECTION_MAX_PAGES = 10;

/** The subset of backendApi this client needs (injectable for tests). */
export interface ProjectionHttp {
  get(url: string, config?: { params?: Record<string, unknown> }): Promise<{ data: unknown }>;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

/** Shape check of one page; null when anything required is missing. */
export function parseProjectionPage(data: unknown): CapabilityProjectionWire | null {
  if (!isRecord(data)) return null;
  const { release_state, reason_code, surface, items, meta } = data;
  if (release_state !== 'ADMITTED' && release_state !== 'AUTHORITY_UNAVAILABLE') return null;
  if (typeof reason_code !== 'string' || typeof surface !== 'string') return null;
  if (!Array.isArray(items) || !isRecord(meta)) return null;
  if (typeof meta.has_more !== 'boolean' || typeof meta.complete !== 'boolean') return null;
  if (meta.next_cursor !== null && typeof meta.next_cursor !== 'string') return null;
  return data as unknown as CapabilityProjectionWire;
}

function unavailable(failure: ProjectionFailure, view: UxOutcome, nowMs: number): CapabilityProjection {
  return { status: 'unavailable', failure, view, atMs: nowMs };
}

/** The explanation for a projection that is unusable but not a load error. */
export function releaseUnavailableView(): UxOutcome {
  return outcomeFromCode(UX_OUTCOME_CODES.LEGACY_AUTHORITY_UNAVAILABLE, 'read');
}

/** A read that cannot be trusted: error state (re-read is safe). */
export function untrustedReadView(): UxOutcome {
  return outcomeFromCode(null, 'read');
}

export async function fetchCapabilityProjection(
  http: ProjectionHttp,
  now: () => number = Date.now,
): Promise<CapabilityProjection> {
  const admitted = new Set<string>();
  let after: string | undefined;
  try {
    for (let page = 0; page < PROJECTION_MAX_PAGES; page += 1) {
      const res = await http.get(CAPABILITY_PROJECTION_PATH, {
        params: {
          surface: PORTAL_SURFACE,
          limit: PROJECTION_PAGE_LIMIT,
          ...(after ? { after } : {}),
        },
      });
      const body = parseProjectionPage(res.data);
      if (!body) return unavailable('malformed', untrustedReadView(), now());
      if (body.release_state !== 'ADMITTED') {
        return unavailable('release_unavailable', releaseUnavailableView(), now());
      }
      if (body.surface !== PORTAL_SURFACE) {
        return unavailable('malformed', untrustedReadView(), now());
      }
      for (const item of body.items) {
        if (
          isRecord(item) &&
          item.release_state === 'ADMITTED' &&
          typeof item.operation_id === 'string' &&
          item.operation_id.length > 0
        ) {
          admitted.add(item.operation_id);
        }
      }
      if (!body.meta.has_more) {
        if (!body.meta.complete) return unavailable('incomplete', untrustedReadView(), now());
        return { status: 'ready', admitted, fetchedAtMs: now() };
      }
      const next = body.meta.next_cursor;
      if (!next || next === after) return unavailable('incomplete', untrustedReadView(), now());
      after = next;
    }
    return unavailable('incomplete', untrustedReadView(), now());
  } catch (error) {
    const view = outcomeFromResponse(responseLikeFromError(error), 'read');
    return unavailable(view.state === 'disabled' ? 'release_unavailable' : 'load_failed', view, now());
  }
}
