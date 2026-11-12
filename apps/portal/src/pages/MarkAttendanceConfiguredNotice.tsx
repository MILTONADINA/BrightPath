import { Alert, AlertDescription } from "@/components/ui/alert";
import type { ConfiguredLoadState } from "./useConfiguredAttendanceSession";

type Props = { state: ConfiguredLoadState; rosterMismatch: boolean };

/**
 * Honest reasons the register cannot be saved (FR-002). Nothing here falls back
 * to another save path: the teacher sees why, and Save stays disabled.
 */
export function MarkAttendanceConfiguredNotice({ state, rosterMismatch }: Props) {
  let message: string | null = null;
  if (state === "policy_not_configured") {
    message =
      "Your school has not published an attendance policy, so attendance cannot be saved yet. Ask your school administrator to publish one.";
  } else if (state === "session_choice_required") {
    message =
      "Your school's attendance policy has more than one session for a day. Open this register from the session you are marking.";
  } else if (rosterMismatch) {
    message =
      "The class list differs from the attendance roster on the server. Reload the page before marking.";
  }
  if (!message) return null;
  return (
    <Alert role="status">
      <AlertDescription>{message}</AlertDescription>
    </Alert>
  );
}
