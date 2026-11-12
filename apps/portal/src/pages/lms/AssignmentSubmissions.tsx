/**
 * Assignment Submissions (feature 65): attempt, receipt-version and lateness view.
 *
 * Staff review the retained attempt versions (audit read) and the lateness facts of an
 * assignment. The page no longer shows a score on the submission, a "late" status badge
 * or a score average: results are a separate immutable aggregate and a late-work penalty
 * is only a separate consequence record. There is no grading control here and no
 * student/guardian submit screen (out of scope, LB-08). Online-only (LB-18).
 */
import { useState } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { PageHeader } from "@/components/shared/PageHeader";
import { useAssignmentSubmissions } from "@/hooks/queries/useLMS";
import { asLmsModelError } from "@/hooks/useLmsAssignmentModel";
import { AttemptVersionsDialog } from "@/components/lms/assignment-model/AttemptVersionsDialog";
import { LatenessFactsPanel } from "@/components/lms/assignment-model/LatenessFactsPanel";
import {
  LmsErrorAlert,
  LmsOnlineOnlyBanner,
  LmsSkeletonRows,
  TOUCH_TARGET_SX,
} from "@/components/lms/assignment-model/LmsModelStates";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Only descriptive fields of the legacy listing are displayed; no score or late status.
interface SubmissionRow {
  id: string;
  student_name?: string;
  submitted_at?: string | null;
}

export default function AssignmentSubmissions() {
  const [assignmentInput, setAssignmentInput] = useState("");
  const [attemptInput, setAttemptInput] = useState("");
  const [versionsOpen, setVersionsOpen] = useState(false);

  const assignmentId = UUID.test(assignmentInput.trim()) ? assignmentInput.trim() : "";
  const attemptId = UUID.test(attemptInput.trim()) ? attemptInput.trim() : "";

  const submissions = useAssignmentSubmissions(assignmentId);
  const listError = asLmsModelError(submissions.error);
  const rows = ((submissions.data || []) as unknown as SubmissionRow[]).slice(0, 100);

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 3 }}>
      <PageHeader title="Assignment Submissions" description="Attempts, receipts and lateness facts" />
      <LmsOnlineOnlyBanner />

      <Paper variant="outlined" sx={{ p: { xs: 2, md: 3 } }}>
        <Stack direction={{ xs: "column", md: "row" }} spacing={2} alignItems={{ md: "flex-start" }}>
          <TextField
            label="Assignment ID"
            value={assignmentInput}
            onChange={(e) => setAssignmentInput(e.target.value)}
            error={assignmentInput.trim() !== "" && !assignmentId}
            helperText={assignmentInput.trim() !== "" && !assignmentId ? "Enter a valid assignment ID." : " "}
            sx={{ minWidth: 320 }}
          />
          <TextField
            label="Attempt ID (audit)"
            value={attemptInput}
            onChange={(e) => setAttemptInput(e.target.value)}
            error={attemptInput.trim() !== "" && !attemptId}
            helperText={attemptInput.trim() !== "" && !attemptId ? "Enter a valid attempt ID." : " "}
            disabled={!assignmentId}
            sx={{ minWidth: 320 }}
          />
          <Button variant="outlined" onClick={() => setVersionsOpen(true)} disabled={!assignmentId || !attemptId} sx={TOUCH_TARGET_SX}>
            View attempt versions
          </Button>
        </Stack>
      </Paper>

      {!assignmentId && (
        <Typography color="text.secondary" sx={{ textAlign: "center", py: 4 }}>
          Enter an assignment ID to view its submissions and lateness facts.
        </Typography>
      )}

      {assignmentId && (
        <>
          <Paper variant="outlined" sx={{ p: { xs: 2, md: 3 }, display: "flex", flexDirection: "column", gap: 2 }}>
            <Typography component="h2" variant="h6">
              Submissions
            </Typography>
            {submissions.isLoading && <LmsSkeletonRows label="Loading submissions" />}
            {listError && (
              <Box sx={{ display: "flex", flexDirection: "column", gap: 1, alignItems: "flex-start" }}>
                <LmsErrorAlert error={listError} />
                {listError.kind !== "denied" && (
                  <Button onClick={() => void submissions.refetch()} sx={TOUCH_TARGET_SX}>
                    Retry
                  </Button>
                )}
              </Box>
            )}
            {!submissions.isLoading && !listError && rows.length === 0 && (
              <Typography color="text.secondary">No submissions yet.</Typography>
            )}
            {!submissions.isLoading && !listError && rows.length > 0 && (
              <Table aria-label="Submissions">
                <TableHead>
                  <TableRow>
                    <TableCell scope="col">Student</TableCell>
                    <TableCell scope="col">Recorded</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {rows.map((s) => (
                    <TableRow key={s.id}>
                      <TableCell sx={{ fontWeight: 500 }}>{s.student_name || "-"}</TableCell>
                      <TableCell>{s.submitted_at || "-"}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </Paper>

          <Paper variant="outlined" sx={{ p: { xs: 2, md: 3 } }}>
            <LatenessFactsPanel assignmentId={assignmentId} />
          </Paper>
        </>
      )}

      {assignmentId && attemptId && (
        <AttemptVersionsDialog
          open={versionsOpen}
          assignmentId={assignmentId}
          attemptId={attemptId}
          onClose={() => setVersionsOpen(false)}
        />
      )}
    </Box>
  );
}
