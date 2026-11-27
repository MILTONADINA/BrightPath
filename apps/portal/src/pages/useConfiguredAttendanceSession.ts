import { useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  commitConfiguredSession,
  fetchConfiguredRoster,
  fetchConfiguredSession,
  fetchCurrentAttendancePolicy,
  openConfiguredSession,
  type ConfiguredRosterEntry,
  type ConfiguredSessionView,
} from "@/lib/api/attendance-configured";
import type { AttendanceRecord } from "@/components/attendance/conflictTypes";
import type { AttendanceDraft } from "./attendance-marking-guard";
import {
  REFUSAL_MESSAGES,
  buildConfiguredCommit,
  draftDigest,
  enabledDraftStatuses,
  errorCodeOf,
  resolveRosterConflict,
  rosterConflictData,
  selectConfiguredSessionId,
  submitConfiguredAttendance,
} from "./attendance-configured-submit";

/** Identifies one server roster version; the page hydrates its draft once per key. */
export function sessionVersionKey(session: Pick<ConfiguredSessionView, "id" | "roster_version">): string {
  return `${session.id}:${session.roster_version}`;
}

export type ConfiguredLoadState = "loading" | "policy_not_configured" | "session_choice_required" | "error" | "ready";

type Conflict = { local: AttendanceDraft; session: ConfiguredSessionView; roster: ConfiguredRosterEntry[] };
export type SubmitResult = { kind: "committed" } | { kind: "conflict" } | { kind: "refused"; message: string };

/**
 * Loads the server-issued roster (every learner UNMARKED until marked) with its
 * roster and policy versions, and commits one complete aggregate (FR-002).
 * Opening is idempotent by cohort, day and configured session: a reload returns
 * the same aggregate, never a second one.
 */
export function useConfiguredAttendanceSession(classId: string, date: string, requestedSession: string | null) {
  const policyQuery = useQuery({ queryKey: ["attendance-policy-current"], queryFn: fetchCurrentAttendancePolicy, retry: false });
  const configuredSessionId = selectConfiguredSessionId(policyQuery.data ?? null, requestedSession);
  const sessionQuery = useQuery({
    queryKey: ["attendance-configured-session", classId, date, configuredSessionId],
    queryFn: () =>
      openConfiguredSession({ intent_id: crypto.randomUUID(), cohort_id: classId, session_date: date, configured_session_id: configuredSessionId as string }),
    enabled: Boolean(classId && date && configuredSessionId),
    retry: false,
    staleTime: Infinity,
  });
  const [override, setOverride] = useState<{ session: ConfiguredSessionView; roster: ConfiguredRosterEntry[] } | null>(null);
  const session = override?.session ?? sessionQuery.data ?? null;
  const rosterQuery = useQuery({
    queryKey: ["attendance-configured-roster", sessionQuery.data?.id, sessionQuery.data?.roster_version],
    queryFn: () => fetchConfiguredRoster(sessionQuery.data!.id),
    enabled: Boolean(sessionQuery.data?.id),
    retry: false,
  });
  const roster = override?.roster ?? rosterQuery.data ?? null;
  const [conflict, setConflict] = useState<Conflict | null>(null);
  const [isSubmitting, setSubmitting] = useState(false);
  const pendingIntent = useRef<{ digest: string; intentId: string } | null>(null);

  const policyCode = errorCodeOf(policyQuery.error) ?? errorCodeOf(sessionQuery.error);
  let state: ConfiguredLoadState = "ready";
  if (policyCode === "ATTENDANCE_POLICY_NOT_CONFIGURED") state = "policy_not_configured";
  else if (policyQuery.error || sessionQuery.error || rosterQuery.error) state = "error";
  else if (policyQuery.data && !configuredSessionId) state = "session_choice_required";
  else if (!session || !roster) state = "loading";

  const enabledStatuses = useMemo(() => enabledDraftStatuses(policyQuery.data ?? null), [policyQuery.data]);

  async function submit(draft: AttendanceDraft): Promise<SubmitResult> {
    if (!session || !roster) return { kind: "refused", message: "The register is not loaded yet." };
    const digest = `${session.id}:${session.roster_version}:${draftDigest(draft, roster)}`;
    // A retried save of the same marks reuses its intent, so a lost response replays to one commit.
    if (pendingIntent.current?.digest !== digest) pendingIntent.current = { digest, intentId: crypto.randomUUID() };
    const built = buildConfiguredCommit(draft, roster, session, pendingIntent.current.intentId);
    if (!built.ok) return { kind: "refused", message: REFUSAL_MESSAGES[built.reason] };
    setSubmitting(true);
    try {
      const outcome = await submitConfiguredAttendance(
        { commit: commitConfiguredSession, fetchSession: fetchConfiguredSession, fetchRoster: fetchConfiguredRoster },
        session.id,
        built.input,
      );
      if (outcome.kind === "committed") {
        pendingIntent.current = null;
        return { kind: "committed" };
      }
      if (outcome.kind === "roster_conflict") {
        setConflict({ local: draft, session: outcome.session, roster: outcome.roster });
        return { kind: "conflict" };
      }
      return { kind: "refused", message: outcome.message };
    } finally {
      setSubmitting(false);
    }
  }

  /** Apply a conflict choice onto the current server version; the teacher saves again after review. */
  function resolveConflict(
    resolution: "keep-mine" | "keep-server" | "merge",
    merged?: AttendanceRecord[],
  ): { draft: AttendanceDraft; versionKey: string } | null {
    if (!conflict) return null;
    const draft = resolveRosterConflict(resolution, conflict.local, conflict.roster, merged);
    setOverride({ session: conflict.session, roster: conflict.roster });
    pendingIntent.current = null;
    setConflict(null);
    return { draft, versionKey: sessionVersionKey(conflict.session) };
  }

  return {
    state,
    session,
    roster,
    enabledStatuses,
    isSubmitting,
    submit,
    conflictData: conflict ? rosterConflictData(conflict.local, conflict.roster) : null,
    resolveConflict,
    dismissConflict: () => setConflict(null),
  };
}
