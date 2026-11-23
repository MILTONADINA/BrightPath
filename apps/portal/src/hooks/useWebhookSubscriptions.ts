/**
 * Feature 76 tenant-administrator webhooks (FR-002, FR-003, FR-013).
 *
 * Reads are keyset pages from the backend; no client-side cache holds a
 * secret. Create and rotate deliberately do NOT use `useMutation`: the
 * mutation cache would retain the one-time secret in `data`. They resolve
 * the reveal straight to the caller, which keeps it only in dialog state.
 */
import { useCallback, useState } from 'react';
import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import {
  createWebhookSubscription,
  listWebhookDeliveries,
  listWebhookSubscriptions,
  newWebhookIntentId,
  replayWebhookDeliveries,
  revokeWebhookSubscription,
  rotateWebhookSecret,
  updateWebhookSubscription,
  verifyWebhookSubscription,
  type WebhookCreateInput,
  type WebhookSecretReveal,
  type WebhookSubscriptionView,
} from '@/lib/api/integrations/webhook-subscriptions';

const ROOT_KEY = 'webhook-subscriptions';
/** UX spec: no polling faster than 30 s; we do not poll at all. */
const STALE_MS = 30_000;

export function webhookListKey(organizationId: string | null) {
  return [ROOT_KEY, 'list', organizationId] as const;
}

export function webhookDeliveriesKey(organizationId: string | null, webhookId: string | null) {
  return [ROOT_KEY, 'deliveries', organizationId, webhookId] as const;
}

/** School (ADR-006 leaf) scope from the caller's profile; never guessed. */
export function useWebhookScope(): string | null {
  const { profile } = useAuth();
  return profile?.organization_id ?? profile?.school_id ?? null;
}

export function useWebhookSubscriptions() {
  const organizationId = useWebhookScope();
  const queryClient = useQueryClient();

  const list = useInfiniteQuery({
    queryKey: webhookListKey(organizationId),
    enabled: organizationId !== null,
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) => listWebhookSubscriptions(organizationId as string, pageParam),
    getNextPageParam: (last) => last.next_cursor ?? undefined,
    staleTime: STALE_MS,
    retry: false,
  });

  const invalidate = useCallback(
    () => queryClient.invalidateQueries({ queryKey: [ROOT_KEY] }),
    [queryClient],
  );

  const requireScope = useCallback((): string => {
    if (!organizationId) throw new Error('No school scope for webhooks');
    return organizationId;
  }, [organizationId]);

  const [secretActionPending, setSecretActionPending] = useState(false);

  /** One-time reveal; the caller must drop the secret when its dialog closes. */
  const runSecretAction = useCallback(
    async (action: (orgId: string) => Promise<WebhookSecretReveal>) => {
      const orgId = requireScope();
      setSecretActionPending(true);
      try {
        const reveal = await action(orgId);
        void invalidate();
        return reveal;
      } finally {
        setSecretActionPending(false);
      }
    },
    [invalidate, requireScope],
  );

  const create = useCallback(
    (input: WebhookCreateInput, intentId: string) =>
      runSecretAction((orgId) => createWebhookSubscription(orgId, input, intentId)),
    [runSecretAction],
  );

  const rotate = useCallback(
    (id: string, intentId: string = newWebhookIntentId()) =>
      runSecretAction((orgId) => rotateWebhookSecret(orgId, id, intentId)),
    [runSecretAction],
  );

  const verify = useMutation({
    mutationFn: (id: string) => verifyWebhookSubscription(requireScope(), id, newWebhookIntentId()),
    onSettled: invalidate,
  });

  const setEnabled = useMutation({
    mutationFn: (args: { webhook: WebhookSubscriptionView; enabled: boolean }) =>
      updateWebhookSubscription(
        requireScope(),
        args.webhook.id,
        { version: args.webhook.version, enabled: args.enabled },
        newWebhookIntentId(),
      ),
    onSettled: invalidate,
  });

  const revoke = useMutation({
    mutationFn: (id: string) => revokeWebhookSubscription(requireScope(), id, newWebhookIntentId()),
    onSettled: invalidate,
  });

  const webhooks = list.data?.pages.flatMap((p) => p.data) ?? [];

  return {
    organizationId,
    webhooks,
    isLoading: organizationId !== null && list.isLoading,
    error: list.error,
    refetch: list.refetch,
    hasNextPage: list.hasNextPage,
    fetchNextPage: list.fetchNextPage,
    isFetchingNextPage: list.isFetchingNextPage,
    create,
    rotate,
    secretActionPending,
    verify,
    setEnabled,
    revoke,
  };
}

export function useWebhookDeliveries(webhookId: string | null) {
  const organizationId = useWebhookScope();
  const queryClient = useQueryClient();

  const history = useInfiniteQuery({
    queryKey: webhookDeliveriesKey(organizationId, webhookId),
    enabled: organizationId !== null && webhookId !== null,
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) =>
      listWebhookDeliveries(organizationId as string, webhookId as string, pageParam),
    getNextPageParam: (last) => last.next_cursor ?? undefined,
    staleTime: STALE_MS,
    retry: false,
  });

  const replay = useMutation({
    mutationFn: (deliveryIds: string[]) => {
      if (!organizationId || !webhookId) throw new Error('No webhook scope');
      return replayWebhookDeliveries(organizationId, webhookId, deliveryIds, newWebhookIntentId());
    },
    onSettled: () => { void queryClient.invalidateQueries({ queryKey: webhookDeliveriesKey(organizationId, webhookId) }); },
  });

  return {
    rows: history.data?.pages.flatMap((p) => p.data) ?? [],
    isLoading: history.isLoading,
    error: history.error,
    refetch: history.refetch,
    hasNextPage: history.hasNextPage,
    fetchNextPage: history.fetchNextPage,
    isFetchingNextPage: history.isFetchingNextPage,
    replay,
  };
}
