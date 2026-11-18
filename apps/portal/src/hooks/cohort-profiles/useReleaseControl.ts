/**
 * US-08.5: read-only platform views of release manifests and cohort
 * membership (GET /control/manifests, GET /control/cohorts), keyset-paged at
 * CONTROL_PAGE_LIMIT (backend cap 100). No mutation hook exists: no
 * release-control operation is enabled while ADR-007 is Proposed.
 */
import { useInfiniteQuery } from "@tanstack/react-query";
import {
  classifyCohortError,
  fetchCohortPage,
  fetchManifestPage,
  type CohortPage,
  type ManifestPage,
  type VerificationFailure,
} from "./cohort-profiles-api";

const READ_OPTIONS = {
  retry: false,
  gcTime: 0,
  refetchOnWindowFocus: false,
} as const;

export function useReleaseManifests(enabled = true) {
  const query = useInfiniteQuery<ManifestPage, Error>({
    queryKey: ["cohort-profiles", "control", "manifests"],
    queryFn: ({ pageParam }) => fetchManifestPage((pageParam as string | null) ?? null),
    initialPageParam: null,
    getNextPageParam: (last) => last.next_cursor ?? undefined,
    enabled,
    ...READ_OPTIONS,
  });
  const pages = query.data?.pages ?? [];
  const failures: VerificationFailure[] = pages[0]?.verification_failures ?? [];
  return {
    ...query,
    items: pages.flatMap((p) => p.items),
    failures,
    errorKind: query.error ? classifyCohortError(query.error) : null,
  };
}

export function useCohortMembers(enabled = true) {
  const query = useInfiniteQuery<CohortPage, Error>({
    queryKey: ["cohort-profiles", "control", "cohorts"],
    queryFn: ({ pageParam }) => fetchCohortPage((pageParam as string | null) ?? null),
    initialPageParam: null,
    getNextPageParam: (last) => last.next_cursor ?? undefined,
    enabled,
    ...READ_OPTIONS,
  });
  return {
    ...query,
    items: (query.data?.pages ?? []).flatMap((p) => p.items),
    errorKind: query.error ? classifyCohortError(query.error) : null,
  };
}

/** Short, readable digest prefix; the full value stays available as text. */
export function shortDigest(digest: string | null): string {
  return digest ? `${digest.slice(0, 12)}…` : "none";
}

/** Readable reason for a verification-failure code (code shown alongside). */
const REASON_COPY: Record<string, string> = {
  "RELEASE.MANIFEST.INVALID": "Manifest is malformed or misses a binding",
  "RELEASE.KEY.UNKNOWN": "Signed by a key not in the pinned registry",
  "RELEASE.KEY.REVOKED": "Signed by a revoked key",
  "RELEASE.KEY.EXPIRED": "Signed by an expired key",
  "RELEASE.SIGNATURE.INVALID": "A signature does not match the signed bytes",
  "RELEASE.QUORUM.INSUFFICIENT": "Signer quorum not met",
  "RELEASE.SEQUENCE.REPLAY": "Older or replayed sequence",
  "RELEASE.ENV.MISMATCH": "Wrong target environment",
  "RELEASE.WINDOW.INVALID": "Outside the signed validity window",
  "RELEASE.ROLLBACK.UNAUTHORIZED": "Rollback not authorized",
  "RELEASE.PROVENANCE.BROKEN": "Branch ancestry or CI receipt not verified",
};

export function failureReason(code: string): string {
  return REASON_COPY[code] ?? "Verification failed";
}
