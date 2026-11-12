/**
 * Feature 33 (BPA-SECURITY-OPERATIONS) portal hooks: visitor register, round
 * overview, restricted incident review and facility work orders.
 *
 * Every call goes to the NestJS backend through backendApi; nothing here talks
 * to Supabase. Tenant, school and actor are server-derived, so no request
 * carries them. Every mutation sends a client UUID (`id` or `intent_id`) and
 * the same value as the `Idempotency-Key` header, so a retried request replays
 * the one prior outcome. Mutations never retry on their own.
 */
import { useCallback } from 'react';
import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { backendApi } from '@/lib/backend-api';
import {
  unwrapSecurityOps,
  type FacilityWorkOrder,
  type SecurityIncidentEvidenceRead,
  type SecurityIncidentSummary,
  type SecurityOpsKeysetPage,
  type SecurityRoundAssignment,
  type SecurityRoundView,
  type SecurityVisitorEntry,
} from '@/pages/support/security-ops/security-ops-types';

export * from '@/pages/support/security-ops/security-ops-types';

const BASE = '/security-ops';
const PAGE_LIMIT = 25;
const ROOT_KEY = ['security-ops'] as const;

async function getJson<T>(path: string, params?: Record<string, unknown>): Promise<T> {
  const res = await backendApi.get(path, params ? { params } : undefined);
  return unwrapSecurityOps<T>(res.data);
}

async function postIntent<T>(path: string, body: Record<string, unknown>, intentId: string): Promise<T> {
  const res = await backendApi.post(path, body, { headers: { 'Idempotency-Key': intentId } });
  return unwrapSecurityOps<T>(res.data);
}

function keysetQuery<T>(path: string) {
  return {
    queryFn: ({ pageParam }: { pageParam: string | null }) =>
      getJson<SecurityOpsKeysetPage<T>>(path, {
        limit: PAGE_LIMIT,
        ...(pageParam ? { cursor: pageParam } : {}),
      }),
    initialPageParam: null as string | null,
    getNextPageParam: (last: SecurityOpsKeysetPage<T>) =>
      last.has_more && last.next_cursor ? last.next_cursor : undefined,
    retry: false,
  };
}

function useInvalidate(segment: string) {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: [...ROOT_KEY, segment] });
}

export interface IntentRequest {
  intentId: string;
  body: Record<string, unknown>;
}

export interface IntentOnRecord extends IntentRequest {
  recordId: string;
}

const at = (segment: string, id: string, action: string) =>
  `${BASE}/${segment}/${encodeURIComponent(id)}/${action}`;

// ------------------------------------------------------------- visitors

export function useSecurityVisitorEntries() {
  return useInfiniteQuery({
    queryKey: [...ROOT_KEY, 'visitor-entries'],
    ...keysetQuery<SecurityVisitorEntry>(`${BASE}/visitor-entries`),
  });
}

export function useRegisterSecurityVisitorEntry() {
  const invalidate = useInvalidate('visitor-entries');
  return useMutation({
    mutationFn: ({ intentId, body }: IntentRequest) =>
      postIntent<SecurityVisitorEntry>(`${BASE}/visitor-entries`, { ...body, id: intentId }, intentId),
    onSuccess: () => void invalidate(),
  });
}

export function useExitSecurityVisitorEntry() {
  const invalidate = useInvalidate('visitor-entries');
  return useMutation({
    mutationFn: ({ recordId, intentId }: Omit<IntentOnRecord, 'body'>) =>
      postIntent<SecurityVisitorEntry>(at('visitor-entries', recordId, 'exit'), { intent_id: intentId }, intentId),
    onSuccess: () => void invalidate(),
  });
}

export function useCorrectSecurityVisitorEntry() {
  const invalidate = useInvalidate('visitor-entries');
  return useMutation({
    mutationFn: ({ recordId, intentId, body }: IntentOnRecord) =>
      postIntent<SecurityVisitorEntry>(
        at('visitor-entries', recordId, 'corrections'),
        { ...body, intent_id: intentId },
        intentId,
      ),
    onSuccess: () => void invalidate(),
  });
}

// --------------------------------------------------------------- rounds

/** The caller's own assignments (the backend serves no school-wide list). */
export function useSecurityRoundAssignments() {
  return useInfiniteQuery({
    queryKey: [...ROOT_KEY, 'round-assignments'],
    ...keysetQuery<SecurityRoundAssignment>(`${BASE}/round-assignments`),
  });
}

export function useSecurityRoundView(roundId: string | null) {
  return useQuery({
    queryKey: [...ROOT_KEY, 'rounds', roundId],
    queryFn: () => getJson<SecurityRoundView>(`${BASE}/rounds/${encodeURIComponent(roundId ?? '')}`),
    enabled: !!roundId,
    retry: false,
  });
}

// ------------------------------------------------------------ incidents

/** Allegation summaries only; evidence is never part of the list (FR-005). */
export function useSecurityIncidentSummaries(page: number) {
  return useQuery({
    queryKey: [...ROOT_KEY, 'incidents', page],
    queryFn: () => getJson<SecurityIncidentSummary[]>(`${BASE}/incidents`, { limit: PAGE_LIMIT, page }),
    retry: false,
  });
}

export const SECURITY_INCIDENT_PAGE_LIMIT = PAGE_LIMIT;

/**
 * FR-005: evidence is re-authorized by the server on every read, so the
 * portal keeps no cached copy (gcTime 0) and never retries a denial.
 */
export function useSecurityIncidentEvidence(incidentId: string | null) {
  return useQuery({
    queryKey: [...ROOT_KEY, 'incident-evidence', incidentId],
    queryFn: () =>
      getJson<SecurityIncidentEvidenceRead>(`${BASE}/incidents/${encodeURIComponent(incidentId ?? '')}`),
    enabled: !!incidentId,
    retry: false,
    staleTime: 0,
    gcTime: 0,
  });
}

/** Drop any evidence held in memory (access ended or the view closed). */
export function useForgetSecurityIncidentEvidence() {
  const qc = useQueryClient();
  return useCallback(
    (incidentId: string) => qc.removeQueries({ queryKey: [...ROOT_KEY, 'incident-evidence', incidentId] }),
    [qc],
  );
}

export function useAppendSecurityIncidentEvidence() {
  const invalidate = useInvalidate('incident-evidence');
  return useMutation({
    mutationFn: ({ recordId, intentId, body }: IntentOnRecord) =>
      postIntent<{ incident_id: string; version: number }>(
        at('incidents', recordId, 'evidence-versions'),
        { ...body, intent_id: intentId },
        intentId,
      ),
    onSuccess: () => void invalidate(),
  });
}

export function useChangeSecurityIncidentActor() {
  const invalidate = useInvalidate('incident-evidence');
  return useMutation({
    mutationFn: ({ recordId, intentId, body }: IntentOnRecord) =>
      postIntent<Record<string, unknown>>(at('incidents', recordId, 'actors'), { ...body, intent_id: intentId }, intentId),
    onSuccess: () => void invalidate(),
  });
}

// ---------------------------------------------------------- work orders

export function useFacilityWorkOrders() {
  return useInfiniteQuery({
    queryKey: [...ROOT_KEY, 'work-orders'],
    ...keysetQuery<FacilityWorkOrder>(`${BASE}/work-orders`),
  });
}

export function useCreateFacilityWorkOrder() {
  const invalidate = useInvalidate('work-orders');
  return useMutation({
    mutationFn: ({ intentId, body }: IntentRequest) =>
      postIntent<FacilityWorkOrder>(`${BASE}/work-orders`, { ...body, id: intentId }, intentId),
    onSuccess: () => void invalidate(),
  });
}

export function useAssignFacilityWorkOrder() {
  const invalidate = useInvalidate('work-orders');
  return useMutation({
    mutationFn: ({ recordId, intentId, body }: IntentOnRecord) =>
      postIntent<FacilityWorkOrder>(at('work-orders', recordId, 'assign'), { ...body, intent_id: intentId }, intentId),
    onSuccess: () => void invalidate(),
  });
}

/** FR-002: the body carries the type's completion evidence; never a safety claim. */
export function useCompleteFacilityWorkOrder() {
  const invalidate = useInvalidate('work-orders');
  return useMutation({
    mutationFn: ({ recordId, intentId, body }: IntentOnRecord) =>
      postIntent<FacilityWorkOrder>(at('work-orders', recordId, 'complete'), { ...body, intent_id: intentId }, intentId),
    onSuccess: () => void invalidate(),
  });
}
