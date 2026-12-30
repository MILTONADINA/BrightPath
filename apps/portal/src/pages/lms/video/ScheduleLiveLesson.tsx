/**
 * US-72.2 schedule-lesson contract screen (later profile; no route is
 * registered while the release profile lists no video operation).
 *
 * School-local date and time with the school timezone shown, the server-derived
 * audience summary, a "creating the meeting - do not schedule again" pending
 * state and a reconciled state showing exactly one meeting. A retry reuses the
 * same intent so the server replays instead of creating a second room.
 */
import { useRef, useState, type ChangeEvent } from "react";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import CircularProgress from "@mui/material/CircularProgress";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import {
  lessonErrorKind,
  newLessonIntent,
  scheduleLesson,
  type LessonErrorKind,
  type LessonIntent,
  type LiveLesson,
} from "./lessonVideoApi";

export interface ScheduleLiveLessonProps {
  classId: string;
  subjectId: string;
  /** Display label for the class and subject (never used as authority). */
  label: string;
  /** The school timezone to display next to the wall-clock inputs. */
  schoolTimezone: string;
}

const ERROR_TEXT: Record<LessonErrorKind, string> = {
  not_available: "Live lessons are not available for your school yet.",
  denied: "You cannot schedule a live lesson for this class.",
  already_scheduled: "This lesson is already scheduled. Open it from your lesson list.",
  invalid: "Check the date and times: the lesson must end after it starts on the same day.",
  retry: "We could not confirm the meeting. Check again - this will not create a second meeting.",
};

export default function ScheduleLiveLesson({ classId, subjectId, label, schoolTimezone }: ScheduleLiveLessonProps) {
  const [form, setForm] = useState({ local_date: "", local_start_time: "", local_end_time: "" });
  const [lesson, setLesson] = useState<LiveLesson | null>(null);
  const [error, setError] = useState<LessonErrorKind | null>(null);
  const [busy, setBusy] = useState(false);
  const intent = useRef<LessonIntent | null>(null);

  const submit = async () => {
    // Reuse the intent across retries of the same request.
    intent.current ??= newLessonIntent();
    setBusy(true);
    setError(null);
    try {
      setLesson(await scheduleLesson({ class_id: classId, subject_id: subjectId, ...form }, intent.current));
    } catch (err) {
      setError(lessonErrorKind(err));
    } finally {
      setBusy(false);
    }
  };

  const edit = (key: keyof typeof form) => (event: ChangeEvent<HTMLInputElement>) => {
    intent.current = null; // a changed request is a new intent
    setLesson(null);
    setForm((prev) => ({ ...prev, [key]: event.target.value }));
  };

  const creating = lesson?.meeting_state === "creating";
  const locked = busy || (lesson !== null && !creating);

  return (
    <Paper component="section" aria-labelledby="schedule-live-lesson-title" sx={{ p: 3, maxWidth: 560 }}>
      <Typography id="schedule-live-lesson-title" variant="h5" component="h1" gutterBottom>
        Schedule a live lesson
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        {label}. Times are school time ({schoolTimezone}).
      </Typography>
      <Stack spacing={2}>
        <TextField label="Date" type="date" value={form.local_date} onChange={edit("local_date")}
          InputLabelProps={{ shrink: true }} disabled={locked} required />
        <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
          <TextField label="Starts" type="time" value={form.local_start_time} onChange={edit("local_start_time")}
            InputLabelProps={{ shrink: true }} disabled={locked} required fullWidth />
          <TextField label="Ends" type="time" value={form.local_end_time} onChange={edit("local_end_time")}
            InputLabelProps={{ shrink: true }} disabled={locked} required fullWidth />
        </Stack>
        <Box aria-live="polite">
          {creating && (
            <Alert severity="info" icon={<CircularProgress size={18} />} data-testid="lesson-creating">
              Creating the meeting - do not schedule again. Use "Check again" to see when it is ready.
            </Alert>
          )}
          {lesson?.meeting_state === "ready" && (
            <Alert severity="success" data-testid="lesson-ready">
              One meeting is ready for {lesson.local_date}, {lesson.local_start_time}-{lesson.local_end_time} (school time)
              {lesson.audience_size !== null ? ` for ${lesson.audience_size} learners in this class.` : "."}
            </Alert>
          )}
          {lesson?.meeting_state === "unavailable" && (
            <Alert severity="warning" data-testid="lesson-unavailable">
              The meeting is unavailable. Learners will be offered the lesson notes instead.
            </Alert>
          )}
          {error && (
            <Alert severity={error === "retry" ? "warning" : "error"} data-testid="lesson-error">
              {ERROR_TEXT[error]}
            </Alert>
          )}
        </Box>
        <Button
          variant="contained"
          onClick={() => { void submit(); }}
          disabled={busy || (lesson !== null && !creating) || !form.local_date || !form.local_start_time || !form.local_end_time}
          sx={{ minHeight: 48, alignSelf: "flex-start" }}
          data-testid="schedule-submit"
        >
          {creating || error === "retry" ? "Check again" : "Schedule lesson"}
        </Button>
      </Stack>
    </Paper>
  );
}
