/**
 * State for marking one configured attendance session (FR-006, FR-007, FR-017).
 *
 * - The session is opened (or selected) by cohort, local date and configured
 *   session id; a retry of the same open reuses the same open intent.
 * - Every learner starts UNMARKED; nothing is defaulted to present and there is
 *   no "mark all" action (FR-012, BP-ATTENDANCE-BULK-001 disabled).
 * - Commit is possible only when every learner was marked deliberately.
 * - The commit intent is stable across retries; a roster or policy conflict keeps
 *   the intent and the local marks, and Reload fetches the current versions.
 */
import { useCallback, useRef, useState } from 'react';
import {
  ATTENDANCE_VERSION_CONFLICT_CODES,
  type AttendanceApiRefusal,
  type ConfiguredCommit,
  type ConfiguredSession,
  type PolicyStatus,
  type RosterStatus,
  commitConfiguredSession,
  getConfiguredSession,
  getFullConfiguredRoster,
  isIndeterminate,
  newIntentId,
  openConfiguredSession,
  readAttendanceRefusal,
} from '@/lib/api/attendance-configured';
import { clearCommitIntent, commitIntentFor } from './commit-intent-store';

export type MarkingPhase =
  | 'idle'
  | 'loading'
  | 'ready'
  | 'committing'
  | 'committed'
  | 'closed'
  | 'conflict'
  | 'indeterminate'
  | 'error';

export interface OpenRequest {
  cohortId: string;
  sessionDate: string;
  configuredSessionId: string;
}

export interface ConfiguredMarkingState {
  phase: MarkingPhase;
  session: ConfiguredSession | null;
  learners: string[];
  marks: Record<string, RosterStatus>;
  commitIntentId: string | null;
  committed: ConfiguredCommit | null;
  refusal: AttendanceApiRefusal | null;
  errorMessage: string | null;
}

const INITIAL: ConfiguredMarkingState = {
  phase: 'idle',
  session: null,
  learners: [],
  marks: {},
  commitIntentId: null,
  committed: null,
  refusal: null,
  errorMessage: null,
};

const messageOf = (error: unknown) =>
  readAttendanceRefusal(error)?.message ??
  (error instanceof Error ? error.message : 'The request failed');

/** Every learner carries a deliberate mark (no UNMARKED remains). */
export function isCompletelyMarked(
  learners: string[],
  marks: Record<string, RosterStatus>,
): boolean {
  return learners.length > 0 && learners.every((id) => marks[id] && marks[id] !== 'UNMARKED');
}

/** Merge the server roster with local marks: kept learners keep their local mark. */
function mergeRoster(
  roster: { learner_id: string; status: RosterStatus }[],
  local: Record<string, RosterStatus>,
  committed: boolean,
): { learners: string[]; marks: Record<string, RosterStatus> } {
  const marks: Record<string, RosterStatus> = {};
  for (const entry of roster) {
    marks[entry.learner_id] = committed ? entry.status : local[entry.learner_id] ?? entry.status;
  }
  return { learners: roster.map((e) => e.learner_id), marks };
}

export function useConfiguredMarking() {
  const [state, setState] = useState<ConfiguredMarkingState>(INITIAL);
  const openIntents = useRef(new Map<string, string>());

  const load = useCallback(async (session: ConfiguredSession, local: Record<string, RosterStatus>) => {
    const roster = await getFullConfiguredRoster(session.id);
    const committed = session.status === 'committed';
    const merged = mergeRoster(roster, local, committed);
    setState((prev) => ({
      ...prev,
      session,
      ...merged,
      phase: committed ? 'closed' : 'ready',
      commitIntentId: committed ? null : commitIntentFor(session.id),
      refusal: null,
      errorMessage: null,
    }));
  }, []);

  const open = useCallback(
    async (req: OpenRequest) => {
      const key = `${req.cohortId}|${req.sessionDate}|${req.configuredSessionId}`;
      const intent = openIntents.current.get(key) ?? newIntentId();
      openIntents.current.set(key, intent);
      setState({ ...INITIAL, phase: 'loading' });
      try {
        const session = await openConfiguredSession({
          intent_id: intent,
          cohort_id: req.cohortId,
          session_date: req.sessionDate,
          configured_session_id: req.configuredSessionId,
        });
        await load(session, {});
      } catch (error: unknown) {
        setState({
          ...INITIAL,
          phase: 'error',
          refusal: readAttendanceRefusal(error),
          errorMessage: messageOf(error),
        });
      }
    },
    [load],
  );

  const setMark = useCallback((learnerId: string, status: PolicyStatus) => {
    setState((prev) =>
      prev.phase === 'ready' || prev.phase === 'conflict' || prev.phase === 'indeterminate'
        ? { ...prev, marks: { ...prev.marks, [learnerId]: status } }
        : prev,
    );
  }, []);

  const commit = useCallback(async () => {
    const { session, learners, marks, commitIntentId } = state;
    if (!session || !commitIntentId || !isCompletelyMarked(learners, marks)) return;
    setState((prev) => ({ ...prev, phase: 'committing', refusal: null, errorMessage: null }));
    try {
      const result = await commitConfiguredSession(session.id, {
        intent_id: commitIntentId,
        base_roster_version: session.roster_version,
        policy_version_id: session.policy_version_id,
        marks: learners.map((id) => ({ learner_id: id, status: marks[id] as PolicyStatus })),
      });
      clearCommitIntent(session.id);
      setState((prev) => ({ ...prev, phase: 'committed', committed: result }));
    } catch (error: unknown) {
      const refusal = readAttendanceRefusal(error);
      let phase: MarkingPhase = 'error';
      if (isIndeterminate(error)) phase = 'indeterminate';
      else if (refusal && (ATTENDANCE_VERSION_CONFLICT_CODES as readonly string[]).includes(refusal.code)) {
        phase = 'conflict';
      } else if (refusal?.code === 'ATTENDANCE_SESSION_COMMITTED') phase = 'closed';
      setState((prev) => ({ ...prev, phase, refusal, errorMessage: messageOf(error) }));
    }
  }, [state]);

  /** Fetch the current session versions and roster; the intent and local marks stay. */
  const reload = useCallback(async () => {
    const { session, marks } = state;
    if (!session) return;
    setState((prev) => ({ ...prev, phase: 'loading' }));
    try {
      await load(await getConfiguredSession(session.id), marks);
    } catch (error: unknown) {
      setState((prev) => ({
        ...prev,
        phase: 'error',
        refusal: readAttendanceRefusal(error),
        errorMessage: messageOf(error),
      }));
    }
  }, [state, load]);

  return { state, open, setMark, commit, reload };
}
