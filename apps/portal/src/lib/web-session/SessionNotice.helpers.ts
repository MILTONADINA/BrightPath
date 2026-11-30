import { type BffSessionState } from "./bff-session-types";
import type { SessionNoticeKind } from "./SessionNotice";

/** Map a session state to the notice it needs, if any. */
export function noticeForState(state: BffSessionState): SessionNoticeKind | null {
  if (state.kind === "reauth_required") return "reauth";
  if (state.kind === "operations_not_enabled") return "notEnabled";
  if (state.kind === "unavailable") return state.reason;
  return null;
}
