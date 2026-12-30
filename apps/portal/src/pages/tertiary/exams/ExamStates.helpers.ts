import type { ExamApiErrorInfo } from "@/lib/api/tertiary-exams-core";
import { isSaveOutcomeUnknown } from "@/lib/domain-persistence/save-outcome";

export const ERROR_COPY: Record<ExamApiErrorInfo["kind"], { title: string; body: string }> = {
  denied: { title: "Not available", body: "Your account does not have access to this exam task." },
  not_found: { title: "Not available", body: "This item is not available. Reload the list and try again." },
  conflict: {
    title: "This changed since you opened it",
    body: "Reload to see the latest version, then try again.",
  },
  invalid: { title: "Check the details", body: "Some details were not accepted. Check them and try again." },
  offline: { title: "You are offline", body: "Reconnect and try again. Nothing was saved on this device." },
  disabled: {
    title: "Not switched on yet",
    body: "This exam task is not switched on for your school yet.",
  },
  rate_limited: { title: "Too many attempts", body: "Wait a moment, then try again." },
  server: { title: "Something went wrong", body: "Try again. If it keeps happening, contact support." },
};

export function examErrorCopy(info: ExamApiErrorInfo) {
  return ERROR_COPY[info.kind];
}

/** INV-VERIFY-191: a save answered by nothing, a 408 or an uncoded 5xx may have been applied. */
export const UNCONFIRMED_SAVE_COPY = {
  title: "Not confirmed",
  body: "We could not confirm whether this was saved. Try again: the retry sends the same request and cannot apply it twice.",
};

/** True for a failed save whose outcome is unknown (a release refusal code stays a refusal). */
export function isUnconfirmedExamSave(error: unknown, code: string | null): boolean {
  return !(code && code.startsWith("RELEASE")) && isSaveOutcomeUnknown(error);
}
