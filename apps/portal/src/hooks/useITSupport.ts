/**
 * Feature 20 — ICT support React Query hooks.
 *
 * FR-006 (online-only): React Query is used as an in-memory read cache only.
 * - Every mutation sets `retry: false` (no automatic re-send) and
 *   `networkMode: 'always'`, so an offline write fails immediately instead of
 *   being paused and replayed when connectivity returns (the default
 *   `networkMode: 'online'` is a hidden queue).
 * - Reads also use `networkMode: 'always'` so offline shows the offline state
 *   instead of an endless skeleton; no persister, IndexedDB or service worker.
 * - The caller owns the intent id (see ict-intent.ts) and passes it with the
 *   variables; a retry after a lost response reuses it.
 *
 * Audit is written atomically by the server (FR-004); the portal writes none.
 * Capabilities are presentation only; the server authorizes every call.
 */
import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type InfiniteData,
} from '@tanstack/react-query';
import * as api from '@/lib/api/itSupport';
import { classifyIctError, isIctDeniedKind } from '@/components/ict-support/ict-errors';

export type {
  IctTicket, IctDevice, IctStats, IctCustodyEvent, IctServiceRecord,
  IctIntegrationChange, IctTicketCreateInput, IctPage, CreateITTicketInput,
} from '@/lib/api/itSupport';

export const ICT_QUERY_KEYS = {
  root: ['ict-support'] as const,
  capabilities: ['ict-support', 'capabilities'] as const,
  stats: ['ict-support', 'stats'] as const,
  tickets: ['ict-support', 'tickets'] as const,
  ticket: (id: string) => ['ict-support', 'ticket', id] as const,
  devices: ['ict-support', 'devices'] as const,
  custody: (id: string) => ['ict-support', 'custody', id] as const,
  services: ['ict-support', 'services'] as const,
  integrationChanges: ['ict-support', 'integration-changes'] as const,
};

/** Shared mutation options: never retried, never paused for later replay. */
export const ICT_WRITE_OPTIONS = { retry: false, networkMode: 'always' } as const;

/**
 * Reads: in memory only. A coded server answer (denied, disabled, not found,
 * 5xx) is shown at once with its retry button; only a transport failure with
 * no answer is retried once automatically (reads are side-effect free).
 */
const ICT_READ_OPTIONS = {
  networkMode: 'always' as const,
  staleTime: 30_000,
  retry: (failureCount: number, error: unknown) => {
    const kind = classifyIctError(error).kind;
    if (isIctDeniedKind(kind)) return false;
    return kind === 'no_response' && failureCount < 1;
  },
};

function useCursorList<T>(key: readonly unknown[], fetchPage: (after: string | null) => Promise<api.IctPage<T>>, enabled = true) {
  const query = useInfiniteQuery<api.IctPage<T>, Error, InfiniteData<api.IctPage<T>>, readonly unknown[], string | null>({
    queryKey: key,
    queryFn: ({ pageParam }) => fetchPage(pageParam),
    initialPageParam: null,
    getNextPageParam: (last) => (last.hasMore ? last.nextCursor : undefined),
    enabled,
    ...ICT_READ_OPTIONS,
  });
  const rows = query.data?.pages.flatMap((p) => p.rows) ?? [];
  return { ...query, rows };
}

// ── Capabilities (deny by default) ─────────────────────────────────────────
export function useIctCapabilities() {
  const query = useQuery({
    queryKey: ICT_QUERY_KEYS.capabilities,
    queryFn: api.fetchIctCapabilities,
    ...ICT_READ_OPTIONS,
    retry: false,
  });
  // Any failure, or no answer yet, means no capability is shown.
  const granted = new Set(query.isSuccess ? query.data : []);
  return {
    has: (capability: string) => granted.has(capability),
    isLoading: query.isLoading,
    error: query.error,
    refetch: query.refetch,
  };
}

// ── Reads ──────────────────────────────────────────────────────────────────
export function useITStats() {
  return useQuery({ queryKey: ICT_QUERY_KEYS.stats, queryFn: () => api.fetchITStats(), ...ICT_READ_OPTIONS });
}

export function useIctTickets() {
  return useCursorList(ICT_QUERY_KEYS.tickets, api.fetchIctTicketsPage);
}

export function useIctTicket(ticketId: string | null) {
  return useQuery({
    queryKey: ICT_QUERY_KEYS.ticket(ticketId ?? ''),
    queryFn: () => api.fetchIctTicket(ticketId as string),
    enabled: !!ticketId,
    ...ICT_READ_OPTIONS,
  });
}

export function useIctDevices(enabled = true) {
  return useCursorList(ICT_QUERY_KEYS.devices, api.fetchIctDevicesPage, enabled);
}

export function useIctCustodyEvents(deviceId: string | null) {
  return useCursorList(
    ICT_QUERY_KEYS.custody(deviceId ?? ''),
    (after) => api.fetchIctCustodyPage(deviceId as string, after),
    !!deviceId,
  );
}

export function useIctServices(enabled = true) {
  return useCursorList(ICT_QUERY_KEYS.services, api.fetchIctServicesPage, enabled);
}

export function useIctIntegrationChanges(enabled: boolean) {
  return useCursorList(ICT_QUERY_KEYS.integrationChanges, api.fetchIctIntegrationChangesPage, enabled);
}

// ── Writes ─────────────────────────────────────────────────────────────────
interface WithIntent { intentId: string }

function useIctWrite<V extends WithIntent, R>(
  fn: (vars: V) => Promise<R>,
  invalidate: (vars: V) => ReadonlyArray<readonly unknown[]>,
) {
  const queryClient = useQueryClient();
  return useMutation<R, unknown, V>({
    mutationFn: fn,
    ...ICT_WRITE_OPTIONS,
    onSuccess: (_result, vars) => {
      for (const key of invalidate(vars)) void queryClient.invalidateQueries({ queryKey: key });
    },
  });
}

export function useCreateIctTicket() {
  return useIctWrite(
    (v: WithIntent & { input: api.IctTicketCreateInput }) => api.createIctTicket(v.input, v.intentId),
    () => [ICT_QUERY_KEYS.tickets, ICT_QUERY_KEYS.stats],
  );
}

export function useAssignIctTicket() {
  return useIctWrite(
    (v: WithIntent & { ticketId: string; input: api.IctTicketAssignInput }) =>
      api.assignIctTicket(v.ticketId, v.input, v.intentId),
    (v) => [ICT_QUERY_KEYS.tickets, ICT_QUERY_KEYS.ticket(v.ticketId)],
  );
}

export function useChangeIctTicketStatus() {
  return useIctWrite(
    (v: WithIntent & { ticketId: string; input: api.IctTicketStatusInput }) =>
      api.changeIctTicketStatus(v.ticketId, v.input, v.intentId),
    (v) => [ICT_QUERY_KEYS.tickets, ICT_QUERY_KEYS.ticket(v.ticketId), ICT_QUERY_KEYS.stats],
  );
}

export function useRegisterIctDevice() {
  return useIctWrite(
    (v: WithIntent & { input: api.IctDeviceRegisterInput }) => api.registerIctDevice(v.input, v.intentId),
    () => [ICT_QUERY_KEYS.devices, ICT_QUERY_KEYS.stats],
  );
}

export function useCorrectIctDeviceCustody() {
  return useIctWrite(
    (v: WithIntent & { deviceId: string; input: api.IctDeviceCustodyInput }) =>
      api.correctIctDeviceCustody(v.deviceId, v.input, v.intentId),
    (v) => [ICT_QUERY_KEYS.devices, ICT_QUERY_KEYS.custody(v.deviceId), ICT_QUERY_KEYS.stats],
  );
}

export function useProposeIctIntegrationChange() {
  return useIctWrite(
    (v: WithIntent & { input: api.IctIntegrationProposeInput }) => api.proposeIctIntegrationChange(v.input, v.intentId),
    () => [ICT_QUERY_KEYS.integrationChanges],
  );
}

export function useReviewIctIntegrationChange() {
  return useIctWrite(
    (v: WithIntent & { changeId: string; input: api.IctIntegrationReviewInput }) =>
      api.reviewIctIntegrationChange(v.changeId, v.input, v.intentId),
    () => [ICT_QUERY_KEYS.integrationChanges],
  );
}
