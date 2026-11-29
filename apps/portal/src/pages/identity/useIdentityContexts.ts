/**
 * Server-authorized contexts for the caller (US-21.6). Never cached beyond the
 * mounted view (gcTime 0) and never persisted.
 */
import { useQuery } from "@tanstack/react-query";
import { listIdentityContexts } from "@/lib/api/identity/identity-api";
import type { IdentityContext } from "@/lib/api/identity/identity-api-types";
import { mapIdentityError } from "@/lib/api/identity/identity-error-map";
import {
  IDENTITY_QUERY_OPTIONS,
  outcomeToViewState,
  type IdentityViewState,
} from "@/components/identity/identity-state";

export const IDENTITY_CONTEXTS_QUERY_KEY = ["identity", "contexts"] as const;

export function useIdentityContexts(online: boolean): {
  state: IdentityViewState<IdentityContext[]>;
  /** True when the server answered that more contexts exist than it listed. */
  more: boolean;
  refetch: () => void;
} {
  const query = useQuery({
    queryKey: IDENTITY_CONTEXTS_QUERY_KEY,
    queryFn: listIdentityContexts,
    enabled: online,
    ...IDENTITY_QUERY_OPTIONS,
  });
  const refetch = () => {
    void query.refetch();
  };
  if (!online && !query.data) return { state: { kind: "offline" }, more: false, refetch };
  if (query.isPending) return { state: { kind: "loading" }, more: false, refetch };
  if (query.isError) return { state: outcomeToViewState(mapIdentityError(query.error)), more: false, refetch };
  const items = query.data?.items ?? [];
  return {
    state: items.length === 0 ? { kind: "empty" } : { kind: "ready", data: items },
    more: query.data?.complete === false,
    refetch,
  };
}
