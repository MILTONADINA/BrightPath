/**
 * Feature 65: react-query hooks over the LMS assignment-model calls. Errors are parsed
 * into a typed `LmsModelError` by response code (never HTTP status). Mutations take the
 * caller's intent id so a retry of the same intent replays instead of duplicating.
 * Nothing is cached for offline use: the first-school portal is online-only (LB-18).
 */
import { useCallback, useRef, useState } from "react";
import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  createLmsDraftAssignment,
  decideLmsLatenessConsequence,
  fetchLmsAttemptVersions,
  fetchLmsLatenessFacts,
  publishLmsAssignment,
  requestLmsAssignmentExtension,
  updateLmsDraftAssignment,
  type LmsConsequenceInput,
  type LmsCreateDraftInput,
  type LmsExtensionInput,
  type LmsPublishInput,
} from "@/lib/api/lmsAssignmentModel";
import { newLmsIntentId, parseLmsModelError, type LmsModelError } from "@/lib/api/lmsAssignmentModel-errors";

export const lmsModelKeys = {
  all: ["lms-assignment-model"] as const,
  versions: (assignmentId: string, attemptId: string) => ["lms-assignment-model", "versions", assignmentId, attemptId] as const,
  lateness: (assignmentId: string) => ["lms-assignment-model", "lateness", assignmentId] as const,
};

/** Wraps a call so the rejected value is always a typed LmsModelError. */
async function typed<T>(call: () => Promise<T>): Promise<T> {
  try {
    return await call();
  } catch (error: unknown) {
    throw parseLmsModelError(error);
  }
}

/**
 * One intent id per user intent. It stays the same across retries of the same action and
 * is renewed only after a success or when the user changes the request.
 */
export function useLmsIntent(): [string, () => void] {
  const [intentId, setIntentId] = useState(newLmsIntentId);
  const renew = useCallback(() => setIntentId(newLmsIntentId()), []);
  return [intentId, renew];
}

/**
 * One intent id per content as it is sent. The same body keeps its id across retries, a lost
 * answer, a space that is trimmed and an edit that was undone; any other body gets its own.
 */
export function useLmsContentIntent(): (sent: unknown) => string {
  const ids = useRef(new Map<string, string>());
  return useCallback((sent) => {
    const content = JSON.stringify(sent);
    const id = ids.current.get(content) ?? newLmsIntentId();
    ids.current.set(content, id);
    return id;
  }, []);
}

export function useCreateLmsDraft() {
  return useMutation<Awaited<ReturnType<typeof createLmsDraftAssignment>>, LmsModelError, { input: LmsCreateDraftInput; intentId: string }>({
    mutationFn: ({ input, intentId }) => typed(() => createLmsDraftAssignment(input, intentId)),
    retry: false,
  });
}

export function useUpdateLmsDraft() {
  return useMutation<
    Awaited<ReturnType<typeof updateLmsDraftAssignment>>,
    LmsModelError,
    { id: string; intentId: string; input: Parameters<typeof updateLmsDraftAssignment>[1] }
  >({
    mutationFn: ({ id, input, intentId }) => typed(() => updateLmsDraftAssignment(id, input, intentId)),
    retry: false,
  });
}

export function usePublishLmsAssignment() {
  return useMutation<Awaited<ReturnType<typeof publishLmsAssignment>>, LmsModelError, { id: string; input: LmsPublishInput }>({
    mutationFn: ({ id, input }) => typed(() => publishLmsAssignment(id, input)),
    retry: false,
  });
}

export function useRequestLmsExtension() {
  return useMutation<
    Awaited<ReturnType<typeof requestLmsAssignmentExtension>>,
    LmsModelError,
    { id: string; input: LmsExtensionInput }
  >({
    mutationFn: ({ id, input }) => typed(() => requestLmsAssignmentExtension(id, input)),
    retry: false,
  });
}

export function useLmsAttemptVersions(assignmentId: string, attemptId: string, enabled = true) {
  return useInfiniteQuery({
    queryKey: lmsModelKeys.versions(assignmentId, attemptId),
    queryFn: ({ pageParam }) => typed(() => fetchLmsAttemptVersions(assignmentId, attemptId, { cursor: pageParam, limit: 25 })),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => (last.meta.hasMore ? last.meta.nextCursor : null),
    enabled: enabled && !!assignmentId && !!attemptId,
    retry: false,
    gcTime: 0,
  });
}

export function useLmsLatenessFacts(assignmentId: string, enabled = true) {
  return useInfiniteQuery({
    queryKey: lmsModelKeys.lateness(assignmentId),
    queryFn: ({ pageParam }) => typed(() => fetchLmsLatenessFacts(assignmentId, { cursor: pageParam, limit: 25 })),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => (last.meta.hasMore ? last.meta.nextCursor : null),
    enabled: enabled && !!assignmentId,
    retry: false,
  });
}

export function useDecideLatenessConsequence(assignmentId: string) {
  const queryClient = useQueryClient();
  return useMutation<
    Awaited<ReturnType<typeof decideLmsLatenessConsequence>>,
    LmsModelError,
    { factId: string; input: LmsConsequenceInput }
  >({
    mutationFn: ({ factId, input }) => typed(() => decideLmsLatenessConsequence(assignmentId, factId, input)),
    retry: false,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: lmsModelKeys.lateness(assignmentId) });
    },
  });
}

/** Narrows an unknown react-query error into the typed error. */
export function asLmsModelError(error: unknown): LmsModelError | null {
  if (!error) return null;
  if (typeof error === "object" && error !== null && "kind" in error && "failingInputs" in error) {
    return error as LmsModelError;
  }
  return parseLmsModelError(error);
}
