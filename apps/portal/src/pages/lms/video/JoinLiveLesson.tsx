/**
 * US-72.2 join contract screen (later profile; no route is registered while
 * the release profile lists no video operation).
 *
 * A single "Join lesson" action obtains a fresh personal handoff each time.
 * The handoff is passed straight to the launcher and is never rendered, so
 * there is no copyable permanent link. A non-video alternative (notes or
 * transcript) is always shown. The provider SDK is not loaded until the user
 * chooses to join.
 */
import { useState } from "react";
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import Link from "@mui/material/Link";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import {
  lessonErrorKind,
  newLessonIntent,
  requestJoin,
  type JoinHandoff,
  type LessonErrorKind,
} from "./lessonVideoApi";

export interface JoinLiveLessonProps {
  lessonId: string;
  title: string;
  /** Where the non-video alternative (notes or transcript) lives. */
  alternativeHref: string;
  /** Hands the single-use handoff to the approved launcher; never displayed. */
  onHandoff: (handoff: JoinHandoff) => void;
}

const ERROR_TEXT: Record<LessonErrorKind, string> = {
  not_available: "Live lessons are not available right now. Use the lesson notes below.",
  denied: "You cannot join this lesson. Use the lesson notes below.",
  already_scheduled: "Try joining again.",
  invalid: "Try joining again.",
  retry: "We could not prepare your join. Try again - your lesson is not affected.",
};

export default function JoinLiveLesson({ lessonId, title, alternativeHref, onHandoff }: JoinLiveLessonProps) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<LessonErrorKind | null>(null);

  const join = async () => {
    setBusy(true);
    setError(null);
    try {
      // Every press is a new, personal, single-use handoff.
      onHandoff(await requestJoin(lessonId, newLessonIntent()));
    } catch (err) {
      setError(lessonErrorKind(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Paper component="section" aria-labelledby="join-live-lesson-title" sx={{ p: 3, maxWidth: 560 }}>
      <Typography id="join-live-lesson-title" variant="h5" component="h1" gutterBottom>
        {title}
      </Typography>
      <Stack spacing={2}>
        <Button
          variant="contained"
          onClick={() => { void join(); }}
          disabled={busy}
          sx={{ minHeight: 48, alignSelf: "flex-start" }}
          data-testid="join-lesson"
        >
          {busy ? "Preparing your join..." : "Join lesson"}
        </Button>
        <div aria-live="polite">
          {error && (
            <Alert severity={error === "retry" ? "warning" : "info"} data-testid="join-error">
              {ERROR_TEXT[error]}
            </Alert>
          )}
        </div>
        <Typography variant="body2" data-testid="non-video-alternative">
          Prefer not to use video, or the connection is poor?{" "}
          <Link href={alternativeHref} underline="always">
            Read the lesson notes or transcript
          </Link>
          .
        </Typography>
      </Stack>
    </Paper>
  );
}
