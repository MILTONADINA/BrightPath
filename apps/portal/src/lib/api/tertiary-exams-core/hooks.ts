/**
 * React Query hooks for the feature 87 staff screens. Reads are online-only
 * (no persisted cache: these views are not approved cached views, FR-021), and
 * no hook auto-refreshes faster than the 60 s floor in the UX spec.
 */
import { useRef } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { newIntentId } from "./http";
import {
  cancelExamPeriod,
  getExamClock,
  issueExamSlip,
  listExamModeActivations,
  listTertiaryExamPeriods,
  listTertiaryExamRegistrations,
  publishExamPeriod,
  recordExamAttempt,
  recordRegistrationDecision,
  requestExamArrangement,
  setExamMode,
  supersedeExamPeriod,
} from "./operations";
import type {
  ExamAttemptInput,
  RegistrationDecisionInput,
  SetExamModeInput,
  SupersedeExamPeriodInput,
} from "./types";

export const examCoreKeys = {
  modes: ["tertiary-exams-core", "modes"] as const,
  periods: ["tertiary-exams-core", "periods"] as const,
  clock: ["tertiary-exams-core", "clock"] as const,
  registrations: (periodId: string) => ["tertiary-exams-core", "registrations", periodId] as const,
};

const READ_OPTIONS = { staleTime: 60_000, retry: false, refetchOnWindowFocus: false } as const;

export function useExamModeActivations() {
  return useQuery({ queryKey: examCoreKeys.modes, queryFn: listExamModeActivations, ...READ_OPTIONS });
}

export function useTertiaryExamPeriods() {
  return useQuery({ queryKey: examCoreKeys.periods, queryFn: listTertiaryExamPeriods, ...READ_OPTIONS });
}

export function useExamClock() {
  return useQuery({ queryKey: examCoreKeys.clock, queryFn: getExamClock, ...READ_OPTIONS });
}

export function useTertiaryExamRegistrations(periodId: string) {
  return useQuery({
    queryKey: examCoreKeys.registrations(periodId),
    queryFn: () => listTertiaryExamRegistrations(periodId || undefined),
    ...READ_OPTIONS,
  });
}

/**
 * One intent id per user action. The id is kept across retries of the same
 * action (so a retry replays) and replaced only after a success or when the
 * caller starts a new action with `reset()`.
 */
export function useIntent() {
  const ref = useRef<string>(newIntentId());
  return {
    current: () => ref.current,
    reset: () => {
      ref.current = newIntentId();
    },
  };
}

function useIntentMutation<TVars, TResult>(
  run: (vars: TVars, intentId: string) => Promise<TResult>,
  invalidate: readonly (readonly unknown[])[],
) {
  const client = useQueryClient();
  const intent = useIntent();
  const mutation = useMutation({
    mutationFn: (vars: TVars) => run(vars, intent.current()),
    onSuccess: async () => {
      intent.reset();
      await Promise.all(invalidate.map((queryKey) => client.invalidateQueries({ queryKey })));
    },
  });
  return { ...mutation, newAction: intent.reset };
}

export function useSetExamMode() {
  return useIntentMutation((vars: SetExamModeInput, id) => setExamMode(vars, id), [examCoreKeys.modes]);
}

export function usePublishExamPeriod() {
  return useIntentMutation((periodId: string, id) => publishExamPeriod(periodId, id), [examCoreKeys.periods]);
}

export function useCancelExamPeriod() {
  return useIntentMutation((periodId: string, id) => cancelExamPeriod(periodId, id), [examCoreKeys.periods]);
}

export function useSupersedeExamPeriod() {
  return useIntentMutation(
    (vars: { periodId: string; input: SupersedeExamPeriodInput }, id) =>
      supersedeExamPeriod(vars.periodId, vars.input, id),
    [examCoreKeys.periods],
  );
}

export function useRecordRegistrationDecision(periodId: string) {
  return useIntentMutation(
    (vars: { registrationId: string; input: RegistrationDecisionInput }, id) =>
      recordRegistrationDecision(vars.registrationId, vars.input, id),
    [examCoreKeys.registrations(periodId)],
  );
}

export function useRecordExamAttempt() {
  return useIntentMutation(
    (vars: { registrationId: string; input: ExamAttemptInput }, id) =>
      recordExamAttempt(vars.registrationId, vars.input, id),
    [],
  );
}

export function useIssueExamSlip() {
  return useIntentMutation((registrationId: string, id) => issueExamSlip(registrationId, id), []);
}

export function useRequestExamArrangement() {
  return useIntentMutation(
    (vars: { registrationId: string; reason: string }, id) =>
      requestExamArrangement(vars.registrationId, vars.reason, id),
    [],
  );
}
