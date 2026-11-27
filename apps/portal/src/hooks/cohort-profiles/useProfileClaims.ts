/**
 * US-08.1: the caller tenant's profile claims (GET /profile/claims). Online
 * only: no retry on refusal, no persisted cache, nothing shown offline.
 */
import { useQuery } from "@tanstack/react-query";
import {
  classifyCohortError,
  fetchProfileClaims,
  type ProfileClaimCell,
  type ProfileClaimsView,
} from "./cohort-profiles-api";

export const PROFILE_CLAIMS_QUERY_KEY = ["cohort-profiles", "claims"] as const;

/** Dimensions in display order; any other dimension follows alphabetically. */
const DIMENSION_ORDER = ["country", "locale", "provider"];

export interface ClaimGroup {
  dimension: string;
  cells: ProfileClaimCell[];
}

export function groupClaimCells(cells: readonly ProfileClaimCell[]): ClaimGroup[] {
  const groups = new Map<string, ProfileClaimCell[]>();
  for (const cell of cells) {
    const list = groups.get(cell.dimension) ?? [];
    list.push(cell);
    groups.set(cell.dimension, list);
  }
  const rank = (d: string) => {
    const i = DIMENSION_ORDER.indexOf(d);
    return i === -1 ? DIMENSION_ORDER.length : i;
  };
  return [...groups.entries()]
    .sort(([a], [b]) => rank(a) - rank(b) || a.localeCompare(b))
    .map(([dimension, list]) => ({
      dimension,
      cells: [...list].sort((x, y) => x.label.localeCompare(y.label)),
    }));
}

export function useProfileClaims(enabled = true) {
  const query = useQuery<ProfileClaimsView, Error>({
    queryKey: PROFILE_CLAIMS_QUERY_KEY,
    queryFn: fetchProfileClaims,
    enabled,
    retry: false,
    gcTime: 0,
    refetchOnWindowFocus: false,
  });
  return {
    ...query,
    errorKind: query.error ? classifyCohortError(query.error) : null,
    groups: query.data ? groupClaimCells(query.data.cells) : [],
  };
}
