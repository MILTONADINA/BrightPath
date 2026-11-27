/**
 * Configured-session capture for the portal (BP-ATTENDANCE-CAPTURE-001, FR-002).
 *
 * The roster, its roster_version and the policy_version_id come from the server;
 * the commit carries them back with a client intent id, so a stale roster is a
 * typed conflict instead of an overwrite. There is no fallback to the legacy
 * /attendance/records path: a refusal is shown as it is.
 */
import type {
  CommitConfiguredSessionInput,
  ConfiguredAttendancePolicy,
  ConfiguredCommitStatus,
  ConfiguredCommitView,
  ConfiguredRosterEntry,
  ConfiguredSessionView,
} from "@/lib/api/attendance-configured";
import type { AttendanceRecord } from "@/components/attendance/conflictTypes";
import type {
  AttendanceDraft,
  AttendanceDraftStatus,
  MarkedAttendanceStatus,
} from "./attendance-marking-guard";

const TO_WIRE: Partial<Record<MarkedAttendanceStatus, ConfiguredCommitStatus>> = {
  present: "PRESENT",
  absent: "ABSENT",
  excused: "EXCUSED",
};
const FROM_WIRE: Record<string, AttendanceDraftStatus> = {
  PRESENT: "present",
  ABSENT: "absent",
  EXCUSED: "excused",
  UNMARKED: "unmarked",
};

export function errorCodeOf(error: unknown): string | undefined {
  const code = (error as { response?: { data?: { error?: { code?: unknown } } } } | null)
    ?.response?.data?.error?.code;
  return typeof code === "string" ? code : undefined;
}

/** Draft statuses the published policy enables; "unmarked" is never a mark. */
export function enabledDraftStatuses(policy: ConfiguredAttendancePolicy | null): MarkedAttendanceStatus[] {
  const enabled = new Set(policy?.configuration?.statuses ?? []);
  return (Object.keys(TO_WIRE) as MarkedAttendanceStatus[]).filter((s) => {
    const wire = TO_WIRE[s];
    return wire !== undefined && enabled.has(wire);
  });
}

/** The requested configured session if the policy has it, else the only one; otherwise null (choice required). */
export function selectConfiguredSessionId(
  policy: ConfiguredAttendancePolicy | null,
  requested: string | null,
): string | null {
  const ids = policy?.configuration?.sessions.map((s) => s.id) ?? [];
  if (requested) return ids.includes(requested) ? requested : null;
  return ids.length === 1 ? ids[0] : null;
}

/** Draft from the server roster: every learner exactly as the server holds it (UNMARKED stays unmarked). */
export function draftFromRoster(roster: readonly ConfiguredRosterEntry[], previous: AttendanceDraft = {}): AttendanceDraft {
  return Object.fromEntries(
    roster.map((entry) => [
      entry.learner_id,
      { status: FROM_WIRE[entry.status] ?? "unmarked", remarks: previous[entry.learner_id]?.remarks ?? "" },
    ]),
  );
}

export type CommitBuild =
  | { ok: true; input: CommitConfiguredSessionInput }
  | { ok: false; reason: "incomplete" | "status_not_enabled" };

/** One explicit mark per roster learner, or a refusal; never a default. */
export function buildConfiguredCommit(
  draft: AttendanceDraft,
  roster: readonly ConfiguredRosterEntry[],
  session: Pick<ConfiguredSessionView, "roster_version" | "policy_version_id">,
  intentId: string,
): CommitBuild {
  const marks: CommitConfiguredSessionInput["marks"] = [];
  for (const { learner_id } of roster) {
    const status = draft[learner_id]?.status ?? "unmarked";
    if (status === "unmarked") return { ok: false, reason: "incomplete" };
    const wire = TO_WIRE[status];
    if (!wire) return { ok: false, reason: "status_not_enabled" };
    marks.push({ learner_id, status: wire });
  }
  if (marks.length === 0) return { ok: false, reason: "incomplete" };
  return {
    ok: true,
    input: {
      intent_id: intentId,
      base_roster_version: session.roster_version,
      policy_version_id: session.policy_version_id,
      marks,
    },
  };
}

/** A stable fingerprint of the marks, so a retried submit of the same draft reuses its intent. */
export function draftDigest(draft: AttendanceDraft, roster: readonly ConfiguredRosterEntry[]): string {
  return roster.map((r) => `${r.learner_id}:${draft[r.learner_id]?.status ?? "unmarked"}`).join("|");
}

export type SubmitOutcome =
  | { kind: "committed"; commit: ConfiguredCommitView }
  | { kind: "roster_conflict"; session: ConfiguredSessionView; roster: ConfiguredRosterEntry[] }
  | { kind: "refused"; code: string; message: string };

export interface SubmitDeps {
  commit: (id: string, input: CommitConfiguredSessionInput) => Promise<ConfiguredCommitView>;
  fetchSession: (id: string) => Promise<ConfiguredSessionView>;
  fetchRoster: (id: string) => Promise<ConfiguredRosterEntry[]>;
}

export const REFUSAL_MESSAGES: Record<string, string> = {
  incomplete: "Mark every student before saving this register.",
  status_not_enabled: "A chosen status is not enabled by your school's attendance policy.",
  ATTENDANCE_POLICY_NOT_CONFIGURED:
    "Your school has not published an attendance policy, so attendance cannot be saved yet.",
  ATTENDANCE_POLICY_CONFLICT: "The attendance policy changed since this register was opened. Reload it.",
  ATTENDANCE_COMMIT_INCOMPLETE: "The register must mark every student on the roster exactly once.",
  ATTENDANCE_STATUS_NOT_ENABLED: "A chosen status is not enabled by your school's attendance policy.",
  ATTENDANCE_SESSION_COMMITTED: "This register was already saved by someone else. Reload to see it.",
  ATTENDANCE_INTENT_CONFLICT: "This save conflicts with an earlier save. Reload the register.",
};

/** Submit one complete aggregate; a stale roster returns both versions for review. */
export async function submitConfiguredAttendance(
  deps: SubmitDeps,
  sessionId: string,
  input: CommitConfiguredSessionInput,
): Promise<SubmitOutcome> {
  try {
    return { kind: "committed", commit: await deps.commit(sessionId, input) };
  } catch (error) {
    const code = errorCodeOf(error);
    if (code === "ATTENDANCE_ROSTER_CONFLICT") {
      const [session, roster] = await Promise.all([deps.fetchSession(sessionId), deps.fetchRoster(sessionId)]);
      return { kind: "roster_conflict", session, roster };
    }
    if (code && REFUSAL_MESSAGES[code]) return { kind: "refused", code, message: REFUSAL_MESSAGES[code] };
    throw error;
  }
}

/** Both versions for ConflictResolutionDialog: the local draft and the server roster. */
export function rosterConflictData(local: AttendanceDraft, serverRoster: readonly ConfiguredRosterEntry[]) {
  const ids = new Set([...Object.keys(local), ...serverRoster.map((r) => r.learner_id)]);
  const server = draftFromRoster(serverRoster);
  const toRecords = (draft: AttendanceDraft): AttendanceRecord[] =>
    [...ids].filter((id) => draft[id]).map((id) => ({ student_id: id, status: draft[id].status, remarks: draft[id].remarks }));
  return {
    local: toRecords(local),
    server: toRecords(server),
    description:
      "The roster changed on the server since you opened this register. Both versions are kept; choose what to keep, then review and save again.",
  };
}

/**
 * The draft after a conflict choice, keyed by the CURRENT server roster. Learners
 * new to the roster stay unmarked; learners no longer on it are dropped. Nothing
 * is committed here: the teacher reviews and saves again against the new version.
 */
export function resolveRosterConflict(
  resolution: "keep-mine" | "keep-server" | "merge",
  local: AttendanceDraft,
  serverRoster: readonly ConfiguredRosterEntry[],
  merged?: readonly AttendanceRecord[],
): AttendanceDraft {
  const server = draftFromRoster(serverRoster, local);
  if (resolution === "keep-server") return server;
  const chosen: AttendanceDraft =
    resolution === "merge" && merged
      ? Object.fromEntries(merged.map((r) => [r.student_id, { status: r.status as AttendanceDraftStatus, remarks: r.remarks ?? "" }]))
      : local;
  return Object.fromEntries(
    Object.keys(server).map((id) => [id, chosen[id] ?? { status: "unmarked", remarks: "" }]),
  );
}
