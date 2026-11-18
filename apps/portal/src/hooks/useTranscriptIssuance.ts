/**
 * React Query hooks for the staff transcript queue (feature 90).
 *
 * Every effectful hook takes the caller's `intent_id`: one user action keeps one intent
 * across retries (so an indeterminate failure never duplicates an issuance, delivery or
 * capability), and the caller rotates it only after a confirmed success.
 * Online-only: nothing here queues or replays a write.
 */
import { useCallback, useRef } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import {
  downloadIssuedTranscript,
  fetchCurrentFeeObligation,
  fetchIssuanceRecord,
  fetchOfficialTranscriptReadiness,
  fetchTranscriptQueue,
  issueTranscript,
  mintRetrievalCapability,
  recordTranscriptDelivery,
  recordTranscriptLabels,
  selectTranscriptRequest,
  type TranscriptAuthenticity,
  type TranscriptField,
  type TranscriptLabelInput,
} from '@/lib/api/transcript-issuance';

export const transcriptIssuanceKeys = {
  all: ['transcript-issuance'] as const,
  queue: (tenantId?: string | null) => ['transcript-issuance', 'queue', tenantId] as const,
  fee: (requestId: string) => ['transcript-issuance', 'fee', requestId] as const,
  readiness: (issuerId?: string) => ['transcript-issuance', 'readiness', issuerId ?? null] as const,
  record: (issuanceId: string) => ['transcript-issuance', 'record', issuanceId] as const,
};

/**
 * One stable intent id per user action. `intentFor(digest)` returns the same id while the
 * submitted values are unchanged (a retry) and a new one when they change; `rotate` after a
 * confirmed success so the next action is a new intent.
 */
export function useIntentId() {
  const current = useRef<{ id: string; digest: string | null }>({ id: crypto.randomUUID(), digest: null });
  const intentFor = useCallback((digest: string) => {
    if (current.current.digest !== null && current.current.digest !== digest) {
      current.current = { id: crypto.randomUUID(), digest };
    } else {
      current.current.digest = digest;
    }
    return current.current.id;
  }, []);
  const rotate = useCallback(() => {
    current.current = { id: crypto.randomUUID(), digest: null };
  }, []);
  return { intentFor, rotate };
}

export function useTranscriptQueue() {
  const { profile } = useAuth();
  return useQuery({
    queryKey: transcriptIssuanceKeys.queue(profile?.tenant_id),
    queryFn: fetchTranscriptQueue,
    enabled: Boolean(profile?.tenant_id),
    retry: false,
  });
}

export function useTranscriptFeeObligation(requestId: string) {
  return useQuery({
    queryKey: transcriptIssuanceKeys.fee(requestId),
    queryFn: () => fetchCurrentFeeObligation(requestId),
    retry: false,
  });
}

export function useOfficialTranscriptReadiness(issuerId?: string) {
  return useQuery({
    queryKey: transcriptIssuanceKeys.readiness(issuerId),
    queryFn: () => fetchOfficialTranscriptReadiness(issuerId),
    retry: false,
  });
}

export function useTranscriptIssuanceRecord(issuanceId: string | null) {
  return useQuery({
    queryKey: transcriptIssuanceKeys.record(issuanceId ?? 'none'),
    queryFn: () => fetchIssuanceRecord(issuanceId as string),
    enabled: Boolean(issuanceId),
    retry: false,
  });
}

export function useSelectTranscriptRequest(requestId: string) {
  return useMutation({
    mutationFn: (body: {
      intent_id: string;
      purpose_code: string;
      recipient_id: string;
      transcript_type: TranscriptAuthenticity;
    }) => selectTranscriptRequest(requestId, body),
  });
}

export function useRecordTranscriptLabels(requestId: string) {
  return useMutation({
    mutationFn: (body: TranscriptLabelInput) => recordTranscriptLabels(requestId, body),
  });
}

export function useIssueTranscript(requestId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: { intent_id: string; issuer_id: string; requested_fields: TranscriptField[] }) =>
      issueTranscript(requestId, body),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['transcript-issuance', 'queue'] });
    },
  });
}

export function useRecordTranscriptDelivery(requestId: string) {
  return useMutation({
    mutationFn: (body: { intent_id: string; purpose_code: string; recipient_id: string; delivered_at: string }) =>
      recordTranscriptDelivery(requestId, body),
  });
}

/** Saves a Blob without persisting the capability anywhere. */
function saveBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export interface TranscriptDownloadResult {
  downloaded: boolean;
  expires_at: string;
  email_notice: { subject: string; body: string } | null;
}

/**
 * FR-019: mint a short-lived, object-specific capability and download the exact bytes
 * with it. A replayed mint returns no token, so nothing is downloaded and the caller must
 * start a new intent. The token lives only inside this call.
 */
export function useDownloadIssuedTranscript(issuanceId: string) {
  return useMutation({
    mutationFn: async (intentId: string): Promise<TranscriptDownloadResult> => {
      const minted = await mintRetrievalCapability(issuanceId, intentId);
      if (!minted.capability) {
        return { downloaded: false, expires_at: minted.expires_at, email_notice: null };
      }
      const blob = await downloadIssuedTranscript(issuanceId, minted.capability);
      saveBlob(blob, `transcript-issuance-${issuanceId}.json`);
      return { downloaded: true, expires_at: minted.expires_at, email_notice: minted.email_notice ?? null };
    },
  });
}
