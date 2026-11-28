/**
 * US-87.2 supersede / correct dialog. Both create a new draft version of a
 * published period; the published version stays in history. Window instants
 * are entered as school-local wall times and sent as absolute instants with
 * the school's UTC offset at that moment.
 */
import { useEffect, useState } from "react";
import Button from "@mui/material/Button";
import Checkbox from "@mui/material/Checkbox";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import FormControlLabel from "@mui/material/FormControlLabel";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import type { SupersedeExamPeriodInput, TertiaryExamPeriod } from "@/lib/api/tertiary-exams-core";
import { ExamMutationResult } from "./ExamStates";
import { schoolLocalToInstant, instantToSchoolLocal } from "./SupersedePeriodDialog.helpers";

/** Offset (minutes east of UTC) of `timeZone` at the given UTC instant. */

export function SupersedePeriodDialog({
  period,
  timeZone,
  pending,
  error,
  onClose,
  onSubmit,
}: {
  period: TertiaryExamPeriod | null;
  timeZone: string;
  pending: boolean;
  error: unknown;
  onClose: () => void;
  onSubmit: (input: SupersedeExamPeriodInput) => void;
}) {
  const [name, setName] = useState("");
  const [opens, setOpens] = useState("");
  const [closes, setCloses] = useState("");
  const [startInclusive, setStartInclusive] = useState(true);
  const [endInclusive, setEndInclusive] = useState(false);

  useEffect(() => {
    if (!period) return;
    setName(period.name);
    setOpens(instantToSchoolLocal(period.window_opens_at, timeZone));
    setCloses(instantToSchoolLocal(period.window_closes_at, timeZone));
    setStartInclusive(period.window_start_inclusive);
    setEndInclusive(period.window_end_inclusive);
  }, [period, timeZone]);

  const opensAt = schoolLocalToInstant(opens, timeZone);
  const closesAt = schoolLocalToInstant(closes, timeZone);
  const orderOk = Boolean(opensAt && closesAt && new Date(closesAt) > new Date(opensAt));

  const submit = () => {
    if (!opensAt || !closesAt || !orderOk) return;
    onSubmit({
      window_opens_at: opensAt,
      window_closes_at: closesAt,
      window_start_inclusive: startInclusive,
      window_end_inclusive: endInclusive,
      name: name.trim() || undefined,
    });
  };

  return (
    <Dialog open={period !== null} onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle>Correct or supersede this period</DialogTitle>
      <DialogContent>
        <Typography variant="body2" sx={{ mb: 2 }}>
          This creates a new draft version. The published version stays in the history and keeps
          applying until the new version is published. Times are in the school timezone ({timeZone}).
        </Typography>
        <Stack spacing={2}>
          <TextField label="Period name" value={name} onChange={(e) => setName(e.target.value)} />
          <TextField
            label="Window opens (school time)"
            type="datetime-local"
            value={opens}
            onChange={(e) => setOpens(e.target.value)}
            slotProps={{ inputLabel: { shrink: true } }}
            required
          />
          <FormControlLabel
            control={<Checkbox checked={startInclusive} onChange={(e) => setStartInclusive(e.target.checked)} />}
            label="Accept a registration made at exactly the opening time"
          />
          <TextField
            label="Window closes (school time)"
            type="datetime-local"
            value={closes}
            onChange={(e) => setCloses(e.target.value)}
            slotProps={{ inputLabel: { shrink: true } }}
            error={Boolean(opens && closes && !orderOk)}
            helperText={opens && closes && !orderOk ? "The window must close after it opens." : " "}
            required
          />
          <FormControlLabel
            control={<Checkbox checked={endInclusive} onChange={(e) => setEndInclusive(e.target.checked)} />}
            label="Accept a registration made at exactly the closing time"
          />
        </Stack>
        <ExamMutationResult error={error} />
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} sx={{ minHeight: 48 }}>
          Close
        </Button>
        <Button variant="contained" onClick={submit} disabled={!orderOk || pending} sx={{ minHeight: 48 }}>
          Create new draft version
        </Button>
      </DialogActions>
    </Dialog>
  );
}
