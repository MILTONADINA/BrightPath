/**
 * Boarding reconciliation hooks (US-06.8, FR-008, FR-012). Resolving appends a
 * resolution fact on the server; the list is reloaded after every settled
 * attempt so a STALE_VERSION answer shows the current item.
 */

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  listReconciliationItems,
  resolveReconciliationItem,
  type ResolveReconciliationInput,
} from '@/lib/api/boarding/reconciliation';
import type { MutationIntent } from '@/lib/api/boarding/intent';

export const RECONCILIATION_KEY = ['boarding', 'reconciliation-items'] as const;

export function useReconciliationItems(after?: string) {
  return useQuery({
    queryKey: [...RECONCILIATION_KEY, after ?? 'first'],
    queryFn: () => listReconciliationItems({ after }),
    retry: false,
  });
}

export function useResolveReconciliationItem() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      input,
      intent,
    }: {
      input: ResolveReconciliationInput & { itemId: string };
      intent: MutationIntent;
    }) => resolveReconciliationItem(input.itemId, input, intent),
    retry: false,
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: RECONCILIATION_KEY });
    },
  });
}
