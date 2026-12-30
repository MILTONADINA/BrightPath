/**
 * US-87.7: printable, accessible exam slip. A slip is issued only by the
 * backend for the current approved registration and its learner recipient; it
 * never says anything about payment. Recording an arrangements request is not
 * an approval of that arrangement.
 */
import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import MenuItem from "@mui/material/MenuItem";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import PrintIcon from "@mui/icons-material/Print";
import HourglassTopIcon from "@mui/icons-material/HourglassTop";
import {
  formatSchoolTime,
  slipOfferable,
  useIssueExamSlip,
  useRequestExamArrangement,
  useTertiaryExamRegistrations,
} from "@/lib/api/tertiary-exams-core";
import type { ExamSlip } from "@/lib/api/tertiary-exams-core";
import { ExamsNavTabs } from "./ExamsNavTabs";
import { ExamMutationResult, ExamOnlineOnlyNotice, ExamQueryState } from "./ExamStates";

export const SLIP_CONFIRMATION = "Your exam registration is confirmed.";
export const ARRANGEMENT_RECEIVED = "Request received - not yet approved";

/** The printable slip document. Text only: no images, no payment wording. */
export function ExamSlipDocument({ slip }: { slip: ExamSlip }) {
  return (
    <Paper
      component="article"
      variant="outlined"
      aria-labelledby="exam-slip-title"
      data-testid="exam-slip"
      sx={{ p: 3, "@media print": { border: "none", boxShadow: "none", p: 0 } }}
    >
      <Typography id="exam-slip-title" variant="h5" component="h2" sx={{ mb: 2 }}>
        Exam slip
      </Typography>
      <Typography variant="body1" sx={{ mb: 2 }}>
        {SLIP_CONFIRMATION}
      </Typography>
      <Box component="dl" sx={{ m: 0, display: "grid", gridTemplateColumns: "max-content 1fr", gap: 1 }}>
        <Typography component="dt" variant="body2" sx={{ fontWeight: 600 }}>
          Issued to
        </Typography>
        <Typography component="dd" variant="body2" sx={{ m: 0 }}>
          Learner reference {slip.recipient_student_id}
        </Typography>
        <Typography component="dt" variant="body2" sx={{ fontWeight: 600 }}>
          Registration
        </Typography>
        <Typography component="dd" variant="body2" sx={{ m: 0 }}>
          Current and approved when issued
        </Typography>
        <Typography component="dt" variant="body2" sx={{ fontWeight: 600 }}>
          Issued
        </Typography>
        <Typography component="dd" variant="body2" sx={{ m: 0 }}>
          {formatSchoolTime(slip.issued_instant, slip.clock_timezone)}
        </Typography>
        <Typography component="dt" variant="body2" sx={{ fontWeight: 600 }}>
          Slip reference
        </Typography>
        <Typography component="dd" variant="body2" sx={{ m: 0 }}>
          {slip.id}
        </Typography>
      </Box>
      <Typography variant="caption" component="p" sx={{ mt: 2 }}>
        This slip is valid only while the registration stays approved. A later change to the registration
        replaces it.
      </Typography>
    </Paper>
  );
}

export default function ExamSlipPage() {
  const [params, setParams] = useSearchParams();
  const registrationId = params.get("registration") ?? "";
  const registrations = useTertiaryExamRegistrations("");
  const issue = useIssueExamSlip();
  const arrangement = useRequestExamArrangement();
  const [slip, setSlip] = useState<ExamSlip | null>(null);
  const [arrangementReason, setArrangementReason] = useState("");
  const [arrangementDone, setArrangementDone] = useState(false);

  const approved = (registrations.data ?? []).filter(slipOfferable);
  const selected = approved.find((row) => row.id === registrationId) ?? null;

  const choose = (id: string) => {
    setParams(id ? { registration: id } : {});
    setSlip(null);
    setArrangementDone(false);
    setArrangementReason("");
    issue.newAction();
    issue.reset();
    arrangement.newAction();
    arrangement.reset();
  };

  const issueSlip = () => {
    if (!selected) return;
    issue.mutate(selected.id, { onSuccess: (created) => setSlip(created) });
  };

  const sendArrangement = () => {
    if (!selected) return;
    arrangement.mutate(
      { registrationId: selected.id, reason: arrangementReason.trim() },
      { onSuccess: () => setArrangementDone(true) },
    );
  };

  return (
    <Box component="main" sx={{ p: { xs: 2, md: 3 } }}>
      <Box sx={{ "@media print": { display: "none" } }}>
        <Typography variant="h4" component="h1" sx={{ mb: 1 }}>
          Exam slips
        </Typography>
        <ExamsNavTabs title="Slips" />
        <ExamOnlineOnlyNotice />
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          A slip can be issued only for an approved registration, to its own learner.
        </Typography>
        <ExamQueryState
          isLoading={registrations.isLoading}
          error={registrations.error}
          onRetry={() => { void registrations.refetch(); }}
          isEmpty={approved.length === 0}
          emptyMessage="No approved registrations to issue slips for"
        >
          <TextField
            select
            label="Approved registration"
            value={selected ? selected.id : ""}
            onChange={(event) => choose(event.target.value)}
            sx={{ minWidth: 300, mb: 2 }}
          >
            <MenuItem value="">Choose a registration</MenuItem>
            {approved.map((row) => (
              <MenuItem key={row.id} value={row.id}>
                Registered {formatSchoolTime(row.registered_instant, row.clock_timezone)}
              </MenuItem>
            ))}
          </TextField>
        </ExamQueryState>
        {registrationId && !selected && !registrations.isLoading ? (
          <Alert severity="info" sx={{ mb: 2 }}>
            This registration is not approved now, so no slip can be issued for it.
          </Alert>
        ) : null}
      </Box>

      {selected ? (
        <Stack spacing={2}>
          <Stack direction="row" spacing={1} sx={{ "@media print": { display: "none" }, flexWrap: "wrap", gap: 1 }}>
            {slip ? null : (
              <Button variant="contained" onClick={issueSlip} disabled={issue.isPending} sx={{ minHeight: 48 }}>
                Issue slip
              </Button>
            )}
            {slip ? (
              <Button
                variant="outlined"
                startIcon={<PrintIcon />}
                onClick={() => window.print()}
                sx={{ minHeight: 48 }}
              >
                Print slip
              </Button>
            ) : null}
          </Stack>
          <Box sx={{ "@media print": { display: "none" } }}>
            <ExamMutationResult error={issue.error} />
          </Box>
          {slip ? <ExamSlipDocument slip={slip} /> : null}

          <Paper
            variant="outlined"
            component="section"
            aria-label="Special arrangements request"
            sx={{ p: 2, "@media print": { display: "none" } }}
          >
            <Typography variant="subtitle1" component="h2">
              Special arrangements request
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
              Recording a request does not approve it and does not change the registration.
            </Typography>
            {arrangementDone ? (
              <Alert severity="info" icon={<HourglassTopIcon />} role="status">
                {ARRANGEMENT_RECEIVED}
              </Alert>
            ) : (
              <Stack spacing={2}>
                <TextField
                  label="What is requested"
                  helperText="Describe the arrangement only. Do not enter medical details."
                  value={arrangementReason}
                  onChange={(event) => setArrangementReason(event.target.value)}
                  slotProps={{ htmlInput: { maxLength: 500 } }}
                  multiline
                  minRows={2}
                />
                <Box>
                  <Button
                    variant="outlined"
                    onClick={sendArrangement}
                    disabled={!arrangementReason.trim() || arrangement.isPending}
                    sx={{ minHeight: 48 }}
                  >
                    Record request
                  </Button>
                </Box>
              </Stack>
            )}
            <ExamMutationResult error={arrangement.error} />
          </Paper>
        </Stack>
      ) : null}
    </Box>
  );
}
