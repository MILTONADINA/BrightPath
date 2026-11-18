/**
 * Announces a failed publication operation in plain language, mapped from the
 * registered error code. A stale policy is a CONFLICT for the reviewer, not a
 * generic error: nothing was granted and the current schedule is preserved.
 */
import Alert from "@mui/material/Alert";
import AlertTitle from "@mui/material/AlertTitle";
import Button from "@mui/material/Button";
import {
  TIMETABLE_ERROR,
  TIMETABLE_RELEASE_UNAVAILABLE_TITLE,
  isTimetableReleaseUnavailable,
  timetableFailureCopy,
  validationErrorTypes,
  type TimetableFailure,
} from "@/hooks/useTimetablePublication";

const VALIDATION_COPY: Record<string, string> = {
  notice_too_short: "The effective time is earlier than the school's notice period allows.",
  no_collision: "There is no overlap between these slots to excuse.",
  exceptions_not_allowed: "The school's scheduling policy does not allow clash exceptions.",
  exception_invalid: "The exception needs ordered slots and an expiry in the future.",
  validation_required: "The draft must be validated first.",
};

export interface FailureAlertProps {
  failure: TimetableFailure;
  /** Offered only when the outcome is unknown and the same request can be resent. */
  onRetrySame?: () => void;
  retryDisabled?: boolean;
}

export function FailureAlert({ failure, onRetrySame, retryDisabled }: FailureAlertProps) {
  // The active release does not admit this operation (discriminated by code, never
  // by HTTP status): a neutral state with no retry, not an error.
  if (isTimetableReleaseUnavailable(failure)) {
    return (
      <Alert severity="info" role="status" sx={{ mt: 2 }} data-testid="timetable-release-unavailable">
        <AlertTitle>{TIMETABLE_RELEASE_UNAVAILABLE_TITLE}</AlertTitle>
        {timetableFailureCopy(failure)}
      </Alert>
    );
  }
  const stale = failure.code === TIMETABLE_ERROR.POLICY_STALE;
  const unknownOutcome = failure.kind === "ambiguous";
  const severity = stale || unknownOutcome ? "warning" : "error";
  const title = stale
    ? "Conflict: the policy changed"
    : unknownOutcome
      ? "Status unknown"
      : "Not recorded";
  const details = validationErrorTypes(failure)
    .map((type) => VALIDATION_COPY[type])
    .filter((text): text is string => !!text);
  const currentAccommodation = stale
    ? failure.details?.current_accommodation_version
    : undefined;

  return (
    <Alert
      severity={severity}
      role="alert"
      aria-live="assertive"
      action={
        unknownOutcome && onRetrySame ? (
          <Button color="inherit" size="small" onClick={onRetrySame} disabled={retryDisabled}>
            Retry the same request
          </Button>
        ) : undefined
      }
      sx={{ mt: 2 }}
    >
      <AlertTitle>{title}</AlertTitle>
      {timetableFailureCopy(failure)}
      {details.map((text) => (
        <div key={text}>{text}</div>
      ))}
      {typeof currentAccommodation === "number" ? (
        <div>
          The current accommodation policy is version {currentAccommodation}. Review the
          exception against it before recording it again.
        </div>
      ) : null}
    </Alert>
  );
}

export default FailureAlert;
