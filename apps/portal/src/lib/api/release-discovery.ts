/**
 * INV-AUTHZ-034 — the portal's client for server release discovery
 * (`GET /release/discovery`, INV-AUTHZ-033).
 *
 * Discovery is a navigation projection labelled `UX_HINT_ONLY`; the server
 * decides every call. This client reads every page, requires the pages to agree
 * on one manifest digest and one generation (a profile that changed mid-read is
 * discarded, never stitched together), and validates the wire shape strictly.
 * It maps exactly two server answers to a result and throws on everything else:
 *
 *  - a refusal (503 `RELEASE_AUTHORITY_UNAVAILABLE`)  -> `UNAVAILABLE`
 *  - the typed no-profile state                        -> `NO_PROFILE_SELECTED`
 *
 * A network failure, a 401/5xx other than the refusal, or a malformed or
 * inconsistent response throws, so an outage is never rendered as "nothing is
 * available" (INV-TRUTH-001).
 */
import { backendApi } from './backendApi';
import { fetchAllPages } from './pagination';
import {
  RELEASE_DISCOVERY_PATH,
  isReleaseAuthorityRefusal,
} from '@/lib/release/release-refusal';

export const RELEASE_DISCOVERY_PAGE_SIZE = 100;
/** A catalogue holds well under 6,000 operations; more pages is a defect. */
export const RELEASE_DISCOVERY_MAX_PAGES = 60;

export type ReleaseDiscoveryResult =
  | {
      readonly kind: 'PROFILE_SELECTED';
      readonly operations: ReadonlySet<string>;
      readonly manifestDigest: string;
      readonly generation: number;
    }
  | { readonly kind: 'NO_PROFILE_SELECTED' }
  | { readonly kind: 'UNAVAILABLE' };

export class ReleaseDiscoveryError extends Error {
  constructor(reason: string) {
    super(`Release discovery rejected: ${reason}`);
    this.name = 'ReleaseDiscoveryError';
  }
}

const OPERATION_ID = /^(?:http|cron)\.[\w.$-]+$/;
const OPERATION_KINDS: ReadonlySet<string> = new Set(['HTTP_ROUTE', 'SCHEDULE']);

interface DiscoveryPage {
  readonly state: 'PROFILE_SELECTED' | 'NO_PROFILE_SELECTED';
  readonly manifestDigest: string | null;
  readonly generation: number | null;
  readonly operations: readonly string[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parsePage(data: unknown): DiscoveryPage {
  if (!isRecord(data)) throw new ReleaseDiscoveryError('a page is not an object');
  if (data.authority !== 'UX_HINT_ONLY') {
    throw new ReleaseDiscoveryError('a page does not declare itself UX_HINT_ONLY');
  }
  if (data.state === 'NO_PROFILE_SELECTED') {
    if (
      data.operations !== null ||
      data.manifestDigest !== null ||
      data.generation !== null
    ) {
      throw new ReleaseDiscoveryError('a no-profile page carries profile data');
    }
    return {
      state: 'NO_PROFILE_SELECTED',
      manifestDigest: null,
      generation: null,
      operations: [],
    };
  }
  if (data.state !== 'PROFILE_SELECTED') {
    throw new ReleaseDiscoveryError('a page has an unknown state');
  }
  const { manifestDigest, generation, operations } = data;
  if (typeof manifestDigest !== 'string' || manifestDigest.length === 0) {
    throw new ReleaseDiscoveryError('a page has no manifest digest');
  }
  if (typeof generation !== 'number' || !Number.isInteger(generation) || generation < 0) {
    throw new ReleaseDiscoveryError('a page has no valid generation');
  }
  if (!Array.isArray(operations)) {
    throw new ReleaseDiscoveryError('a selected-profile page has no operation list');
  }
  const ids = operations.map((entry): string => {
    if (
      !isRecord(entry) ||
      typeof entry.catalogueOperationId !== 'string' ||
      !OPERATION_ID.test(entry.catalogueOperationId) ||
      typeof entry.kind !== 'string' ||
      !OPERATION_KINDS.has(entry.kind)
    ) {
      throw new ReleaseDiscoveryError('an operation entry is malformed');
    }
    return entry.catalogueOperationId;
  });
  return { state: 'PROFILE_SELECTED', manifestDigest, generation, operations: ids };
}

function assemble(pages: readonly unknown[]): ReleaseDiscoveryResult {
  const parsed = pages.map(parsePage);
  const first = parsed[0];
  // A server only reports more data after a full page; an empty page that is
  // not the last is a defect, not a boundary.
  if (parsed.slice(0, -1).some((page) => page.operations.length === 0)) {
    throw new ReleaseDiscoveryError('an empty page claimed more data');
  }
  if (
    parsed.some(
      (page) =>
        page.state !== first.state ||
        page.manifestDigest !== first.manifestDigest ||
        page.generation !== first.generation,
    )
  ) {
    throw new ReleaseDiscoveryError('the profile changed while it was being read');
  }
  if (first.state === 'NO_PROFILE_SELECTED') return { kind: 'NO_PROFILE_SELECTED' };
  return {
    kind: 'PROFILE_SELECTED',
    operations: new Set(parsed.flatMap((page) => page.operations)),
    manifestDigest: first.manifestDigest as string,
    generation: first.generation as number,
  };
}

export async function fetchReleaseDiscovery(): Promise<ReleaseDiscoveryResult> {
  let pages: unknown[];
  try {
    pages = await fetchAllPages<unknown>(
      (after) =>
        backendApi.get(RELEASE_DISCOVERY_PATH, {
          params: { limit: RELEASE_DISCOVERY_PAGE_SIZE, ...(after ? { cursor: after } : {}) },
          // The transport's cold-start retry sleeps 5 s before re-sending a
          // network failure; marking the call as already retried reports an
          // outage at once, and the query's own single retry covers a blip.
          __coldStartRetry: true,
        }),
      // Never "empty": every page is kept so `assemble` can compare them all.
      // The shared pager drops a trailing empty page, which would hide a
      // profile that flipped to no-profile part-way through the read.
      () => false,
      { maxRows: RELEASE_DISCOVERY_MAX_PAGES, resource: 'Release discovery' },
    );
  } catch (error) {
    if (isReleaseAuthorityRefusal(error)) return { kind: 'UNAVAILABLE' };
    throw error;
  }
  return assemble(pages);
}
