/**
 * Learner relationship list and transitions (US-21.8, FR-011, FR-007).
 * Keyset pages of at most 100; nothing is cached once the view unmounts
 * (gcTime 0) or persisted. Each transition sends the version last read
 * (compare-and-set) and its own intent id; a stale version shows the conflict
 * state and a reload.
 */
import { useState } from "react";
import { useInfiniteQuery, useMutation, useQueryClient, type InfiniteData } from "@tanstack/react-query";
import {
  listLearnerRelationships,
  revokeLearnerRelationship,
  transitionLearnerRelationship,
} from "@/lib/api/identity/identity-api";
import type {
  IdentityLearnerRelationship,
  IdentityLearnerRelationshipPage,
} from "@/lib/api/identity/identity-api-types";
import { mapIdentityError } from "@/lib/api/identity/identity-error-map";
import {
  IDENTITY_MUTATION_OPTIONS,
  IDENTITY_QUERY_OPTIONS,
  outcomeToViewState,
  useIdentityIntent,
  type IdentityViewState,
} from "@/components/identity/identity-state";
import type { RelationshipActionResult } from "@/components/identity/LearnerRelationshipsPanel";
import type { RelationshipAction } from "@/components/identity/RelationshipRow";

type Command =
  | { action: "narrow"; relationship: IdentityLearnerRelationship; effectiveTo: string }
  | { action: "dispute"; relationship: IdentityLearnerRelationship }
  | { action: "revoke"; relationship: IdentityLearnerRelationship };

export function useLearnerRelationships(learnerId: string, online: boolean) {
  const queryClient = useQueryClient();
  const queryKey = ["identity", "learner-relationships", learnerId] as const;
  const intent = useIdentityIntent();
  const [lastCommand, setLastCommand] = useState<string | null>(null);
  const [result, setResult] = useState<RelationshipActionResult | null>(null);

  const query = useInfiniteQuery({
    queryKey,
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) => listLearnerRelationships(learnerId, { cursor: pageParam, limit: 25 }),
    getNextPageParam: (page: IdentityLearnerRelationshipPage) =>
      page.complete ? undefined : (page.next_cursor ?? undefined),
    enabled: online && learnerId !== "",
    ...IDENTITY_QUERY_OPTIONS,
  });

  const replaceItem = (updated: IdentityLearnerRelationship) => {
    queryClient.setQueryData<InfiniteData<IdentityLearnerRelationshipPage>>(queryKey, (data) =>
      data
        ? {
            ...data,
            pages: data.pages.map((page) => ({
              ...page,
              items: page.items.map((item) => (item.id === updated.id ? updated : item)),
            })),
          }
        : data,
    );
  };

  const mutation = useMutation({
    ...IDENTITY_MUTATION_OPTIONS,
    mutationFn: (command: Command) => {
      const base = { intent_id: intent.current(), expected_version: command.relationship.version };
      if (command.action === "revoke") return revokeLearnerRelationship(command.relationship.id, base);
      return transitionLearnerRelationship(command.relationship.id, {
        ...base,
        transition: command.action,
        ...(command.action === "narrow" ? { effective_to: command.effectiveTo } : {}),
      });
    },
    onSuccess: (updated, command) => {
      intent.rotate();
      replaceItem(updated);
      setResult({ kind: "done", action: command.action as RelationshipAction, relationship: updated });
    },
    onError: (error) => {
      const outcome = mapIdentityError(error);
      if (outcome.kind !== "indeterminate") intent.rotate();
      setResult({ kind: "failed", outcome });
    },
  });

  const run = (command: Command) => {
    const key = `${command.action}:${command.relationship.id}:${command.relationship.version}:${
      command.action === "narrow" ? command.effectiveTo : ""
    }`;
    if (lastCommand !== null && lastCommand !== key) intent.rotate();
    setLastCommand(key);
    mutation.mutate(command);
  };

  const items = query.data?.pages.flatMap((page) => page.items) ?? [];
  let state: IdentityViewState<IdentityLearnerRelationship[]>;
  if (!online && !query.data) state = { kind: "offline" };
  else if (query.isPending) state = { kind: "loading" };
  else if (query.isError) state = outcomeToViewState(mapIdentityError(query.error));
  else state = items.length === 0 ? { kind: "empty" } : { kind: "ready", data: items };

  return {
    state,
    result,
    busy: mutation.isPending,
    hasMore: query.hasNextPage,
    loadingMore: query.isFetchingNextPage,
    loadMore: () => void query.fetchNextPage(),
    reload: () => {
      setResult(null);
      void query.refetch();
    },
    run,
  };
}
