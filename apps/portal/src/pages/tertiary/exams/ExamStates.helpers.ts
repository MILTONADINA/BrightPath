import type { ExamApiErrorInfo } from "@/lib/api/tertiary-exams-core";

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
