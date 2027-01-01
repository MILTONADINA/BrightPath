import Alert from "@mui/material/Alert";
import AlertTitle from "@mui/material/AlertTitle";
import { FAILURE_COPY, type CallbackFailure } from "./provider-callbacks-api";

export function FailureAlert({ failure }: { failure: CallbackFailure }) {
  const copy = FAILURE_COPY[failure];
  return (
    <Alert severity={copy.severity} data-state={failure}>
      <AlertTitle>{copy.title}</AlertTitle>
      {copy.body}
    </Alert>
  );
}
