/**
 * Feature 90 registrar configuration hooks: grading scale versions, GPA rule
 * versions, GPA projections and transcript readiness. Every read and write goes
 * through the NestJS backend; configuration is online-only, so nothing here is
 * persisted for offline replay and a failed write is never retried with a new
 * intent (the caller keeps the intent until the outcome is known).
 */

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  activateGpaRule,
  activateGradingScale,
  classifyConfigError,
  fetchCurrentGpaProjection,
  fetchCurrentGpaRule,
  fetchCurrentGradingScale,
  fetchTranscriptReadiness,
  publishGpaProjection,
  type ActivateGradingScaleInput,
  type GpaTreatments,
  type TranscriptOperation,
} from '@/lib/api/transcript-gpa-config';

export const transcriptGpaKeys = {
  scale: ['transcript-gpa', 'scale-version', 'current'] as const,
  rule: ['transcript-gpa', 'gpa-rule', 'current'] as const,
  projection: (studentId: string) => ['transcript-gpa', 'gpa-projection', studentId] as const,
  readiness: (operation: TranscriptOperation) => ['transcript-gpa', 'readiness', operation] as const,
};

/** A 4xx answer (not configured, denied, refused) is final; only transport faults retry. */
function retryTransport(failureCount: number, error: unknown): boolean {
  const kind = classifyConfigError(error).kind;
  return (kind === 'error' || kind === 'offline') && failureCount < 2;
}

export function useCurrentGradingScale(enabled = true) {
  return useQuery({
    queryKey: transcriptGpaKeys.scale,
    queryFn: fetchCurrentGradingScale,
    retry: retryTransport,
    enabled,
  });
}

export function useActivateGradingScale() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: ActivateGradingScaleInput) => activateGradingScale(input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: transcriptGpaKeys.scale });
      void queryClient.invalidateQueries({ queryKey: ['transcript-gpa', 'readiness'] });
    },
  });
}

export function useCurrentGpaRule() {
  return useQuery({
    queryKey: transcriptGpaKeys.rule,
    queryFn: fetchCurrentGpaRule,
    retry: retryTransport,
  });
}

export function useActivateGpaRule() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { intent_id: string; treatments: GpaTreatments }) => activateGpaRule(input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: transcriptGpaKeys.rule });
      void queryClient.invalidateQueries({ queryKey: ['transcript-gpa', 'readiness'] });
    },
  });
}

export function useCurrentGpaProjection(studentId: string | null) {
  return useQuery({
    queryKey: transcriptGpaKeys.projection(studentId ?? ''),
    queryFn: () => fetchCurrentGpaProjection(studentId as string),
    enabled: !!studentId,
    retry: retryTransport,
  });
}

export function usePublishGpaProjection(studentId: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (intentId: string) => {
      if (!studentId) throw new Error('Choose a student first');
      return publishGpaProjection(studentId, intentId);
    },
    onSuccess: (row) => {
      queryClient.setQueryData(transcriptGpaKeys.projection(row.student_id), row);
    },
  });
}

export function useTranscriptReadiness(operation: TranscriptOperation, enabled = true) {
  return useQuery({
    queryKey: transcriptGpaKeys.readiness(operation),
    queryFn: () => fetchTranscriptReadiness(operation),
    retry: retryTransport,
    enabled,
  });
}
