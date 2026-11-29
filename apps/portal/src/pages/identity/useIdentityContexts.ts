/**
 * Server-authorized contexts for the caller (US-21.6). Never cached beyond the
 * mounted view (gcTime 0) and never persisted. The server pages by
 * `next_cursor` (at most 100 a page); further pages are fetched on demand,
 * appended and de-duplicated, like the learner relationship list.
 */
import { useInfiniteQuery } from "@tanstack/react-query";
import { listIdentityContexts } from "@/lib/api/identity/identity-api";
import type { IdentityContext, IdentityContextList } from "@/lib/api/identity/identity-api-types";
import { mapIdentityError, type IdentityOutcome } from "@/lib/api/identity/identity-error-map";
import {
  IDENTITY_QUERY_OPTIONS,
  outcomeToViewState,
  type IdentityViewState,
} from "@/components/identity/identity-state";

export const IDENTITY_CONTEXTS_QUERY_KEY = ["identity", "contexts"] as const;

function uniqueContexts(pages: IdentityContextList[]): IdentityContext[] {
  const seen = new Set<string>();
  const out: IdentityContext[] = [];
  for (const context of pages.flatMap((page) => page.items)) {
    const key = `${context.tenant_id}:${context.organization_id ?? "tenant"}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(context);
  }
  return out;
}

export function useIdentityContexts(online: boolean): {
  state: IdentityViewState<IdentityContext[]>;
  /** True when the server answered that more contexts exist than it listed. */
  more: boolean;
  /** A further page can be requested (the last page carried a cursor). */
  hasNextPage: boolean;
  loadingMore: boolean;
  /** The failure of the last "Show more" request; loaded rows are kept. */
  moreError: IdentityOutcome | null;
  showMore: () => void;
  refetch: () => void;
} {
  const query = useInfiniteQuery({
    queryKey: IDENTITY_CONTEXTS_QUERY_KEY,
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) => listIdentityContexts(pageParam ? { cursor: pageParam } : {}),
    getNextPageParam: (page: IdentityContextList) =>
      page.complete ? undefined : (page.next_cursor ?? undefined),
    enabled: online,
    ...IDENTITY_QUERY_OPTIONS,
  });
  const refetch = () => {
    void query.refetch();
  };
  const paging = {
    hasNextPage: query.hasNextPage,
    loadingMore: query.isFetchingNextPage,
    moreError: query.isFetchNextPageError ? mapIdentityError(query.error) : null,
    showMore: () => void query.fetchNextPage(),
    refetch,
  };
  const none = { ...paging, more: false, hasNextPage: false, moreError: null };
  if (!online && !query.data) return { ...none, state: { kind: "offline" } };
  if (query.isPending) return { ...none, state: { kind: "loading" } };
  if (query.isError && !query.data) return { ...none, state: outcomeToViewState(mapIdentityError(query.error)) };
  const pages = query.data?.pages ?? [];
  const items = uniqueContexts(pages);
  return {
    ...paging,
    state: items.length === 0 ? { kind: "empty" } : { kind: "ready", data: items },
    more: pages[pages.length - 1]?.complete === false,
  };
}
