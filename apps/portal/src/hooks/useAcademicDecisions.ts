/**
 * Academic decision hooks (feature 90): standing decisions, appeals and recognition.
 * Online-only: decisions are never queued offline (spec "Screen Requirements" states).
 */
import { useCallback, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  decideStandingAppeal,
  deriveAwardProjection,
  fetchAwardProjections,
  fetchRecognitionFields,
  fetchStudentStanding,
  fileStandingAppeal,
  recordStandingDecision,
  type AppealOutcome,
  type StandingDecisionInput,
} from '@/lib/api/academic-decisions';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value: string | null | undefined): value is string {
  return typeof value === 'string' && UUID_RE.test(value.trim());
}

function newIntentId(): string {
  return crypto.randomUUID();
}

/**
 * One intent id per logical submission. It is kept across retries of the same
 * submission (so a timeout replays rather than duplicates) and renewed only after a
 * confirmed success or an explicit cancel.
 */
export function useIntentId(): [string, () => void] {
  const [intentId, setIntentId] = useState<string>(newIntentId);
  const renew = useCallback(() => setIntentId(newIntentId()), []);
  return [intentId, renew];
}

export const academicDecisionKeys = {
  standing: (studentId: string) => ['academic-decisions', 'standing', studentId] as const,
  awards: (studentId: string) => ['academic-decisions', 'awards', studentId] as const,
  recognition: (requestId: string, issuerId: string) =>
    ['academic-decisions', 'recognition', requestId, issuerId] as const,
};

export function useStudentStanding(studentId: string | null) {
  return useQuery({
    queryKey: academicDecisionKeys.standing(studentId ?? ''),
    queryFn: () => fetchStudentStanding(studentId as string),
    enabled: isUuid(studentId),
    retry: false,
  });
}

export function useRecordStandingDecision() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ input, intentId }: { input: StandingDecisionInput; intentId: string }) =>
      recordStandingDecision(input, intentId),
    onSuccess: (row) => {
      void queryClient.invalidateQueries({ queryKey: academicDecisionKeys.standing(row.student_id) });
    },
  });
}

export function useFileStandingAppeal() {
  return useMutation({
    mutationFn: ({
      decisionId,
      deadlineExceptionReason,
      intentId,
    }: {
      decisionId: string;
      deadlineExceptionReason?: string;
      intentId: string;
    }) =>
      fileStandingAppeal(
        decisionId,
        { deadline_exception_reason: deadlineExceptionReason },
        intentId,
      ),
  });
}

export function useDecideStandingAppeal() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      appealId,
      outcome,
      reason,
      intentId,
    }: {
      appealId: string;
      outcome: AppealOutcome;
      reason: string;
      intentId: string;
    }) => decideStandingAppeal(appealId, { outcome, reason }, intentId),
    onSuccess: (row) => {
      void queryClient.invalidateQueries({ queryKey: academicDecisionKeys.standing(row.student_id) });
    },
  });
}

export function useAwardProjections(studentId: string | null) {
  return useQuery({
    queryKey: academicDecisionKeys.awards(studentId ?? ''),
    queryFn: () => fetchAwardProjections(studentId as string),
    enabled: isUuid(studentId),
    retry: false,
  });
}

export function useDeriveAwardProjection() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      studentId,
      awardCode,
      intentId,
    }: {
      studentId: string;
      awardCode: string;
      intentId: string;
    }) => deriveAwardProjection({ student_id: studentId, award_code: awardCode }, intentId),
    onSuccess: (row) => {
      void queryClient.invalidateQueries({ queryKey: academicDecisionKeys.awards(row.student_id) });
    },
  });
}

export function useRecognitionFields(requestId: string | null, issuerId: string | null) {
  const trimmedIssuer = issuerId?.trim() ?? '';
  return useQuery({
    queryKey: academicDecisionKeys.recognition(requestId ?? '', trimmedIssuer),
    queryFn: () => fetchRecognitionFields(requestId as string, trimmedIssuer),
    enabled: isUuid(requestId) && trimmedIssuer.length > 0,
    retry: false,
  });
}
