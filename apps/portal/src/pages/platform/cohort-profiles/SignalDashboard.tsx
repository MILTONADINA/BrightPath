/**
 * Operator Signal Dashboard (feature 08 US-08.4, FR-004, Screen Requirements:
 * operations signal dashboard). Request, acceptance, outcome and state age are
 * shown in separate columns; "no data" reads as unknown and alerting, never
 * green. Every status is words plus an icon. Read-only, online-only.
 */
import { useState, type FormEvent } from "react";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import Paper from "@mui/material/Paper";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutline";
import HelpOutlineIcon from "@mui/icons-material/HelpOutline";
import WarningAmberIcon from "@mui/icons-material/WarningAmber";
import { PageHeader } from "@/components/shared/PageHeader";
import { PLATFORM_POLICY_LINKS } from "@/pages/governed-policies/policy-links";
import { PolicySetupLinks } from "@/pages/governed-policies/PolicySetupLinks";
import { useOnlineStatus } from "@/hooks/useOnlineStatus";
import {
  ACCEPTANCE_OUTCOMES,
  finalOutcomes,
  formatAge,
  isValidJourney,
  outcomeCount,
  REQUEST_OUTCOMES,
  signalHealth,
  useSignalDashboard,
  type SignalHealth,
} from "@/hooks/cohort-profiles/useSignalDashboard";
import type { JourneySignal } from "@/hooks/cohort-profiles/cohort-profiles-api";
import { CohortEmpty, CohortError, CohortLoading, OnlineOnlyNotice } from "./CohortProfileStates";

const HEALTH_COPY: Record<SignalHealth, string> = {
  healthy: "Observed",
  alerting: "Alerting: signal missing",
  unknown: "Unknown: no data (alerting)",
};

function HealthChip({ health }: { health: SignalHealth }) {
  const icon =
    health === "healthy" ? (
      <CheckCircleOutlineIcon aria-hidden="true" />
    ) : health === "alerting" ? (
      <WarningAmberIcon aria-hidden="true" />
    ) : (
      <HelpOutlineIcon aria-hidden="true" />
    );
  return (
    <Chip
      size="small"
      icon={icon}
      label={HEALTH_COPY[health]}
      color={health === "healthy" ? "default" : "warning"}
      variant={health === "healthy" ? "outlined" : "filled"}
    />
  );
}

function SignalRow({ signal }: { signal: JourneySignal }) {
  const outcomes = finalOutcomes(signal);
  return (
    <TableRow>
      <TableCell component="th" scope="row">
        {signal.signal_name}
        <Typography variant="caption" display="block">
          Unit: {signal.unit}
        </Typography>
      </TableCell>
      <TableCell>
        <HealthChip health={signalHealth(signal)} />
      </TableCell>
      <TableCell>{outcomeCount(signal, REQUEST_OUTCOMES)}</TableCell>
      <TableCell>{outcomeCount(signal, ACCEPTANCE_OUTCOMES)}</TableCell>
      <TableCell>
        {outcomes.length === 0
          ? "No outcome recorded"
          : outcomes.map((o) => `${o.outcome}: ${o.count}`).join(", ")}
      </TableCell>
      <TableCell>{formatAge(signal.state_age_seconds)}</TableCell>
      <TableCell sx={{ overflowWrap: "anywhere" }}>
        {signal.alert_owner}
        <Typography variant="caption" display="block">
          Runbook: {signal.runbook_ref}
        </Typography>
      </TableCell>
    </TableRow>
  );
}

const SignalDashboard = () => {
  const online = useOnlineStatus();
  const [draft, setDraft] = useState("");
  const [journey, setJourney] = useState<string | null>(null);
  const { data, isLoading, errorKind, refetch } = useSignalDashboard(journey, online);
  const draftInvalid = draft.length > 0 && !isValidJourney(draft);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (isValidJourney(draft)) setJourney(draft);
  };

  let body: JSX.Element | null = null;
  if (!online) body = <OnlineOnlyNotice offline />;
  else if (!journey) {
    body = <CohortEmpty title="No journey selected" message="Enter a journey id to read its signals." />;
  } else if (isLoading) body = <CohortLoading label={`Loading signals for ${journey}`} />;
  else if (errorKind) body = <CohortError kind={errorKind} onRetry={() => void refetch()} />;
  else if (!data || data.signals.length === 0) {
    body = (
      <Alert severity="warning" role="alert">
        No signal data for this journey. Unknown is treated as alerting, never as healthy.
      </Alert>
    );
  } else {
    const alerting = data.signals.filter((s) => signalHealth(s) !== "healthy").length;
    body = (
      <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
        <Typography role="status">
          {alerting > 0
            ? `${alerting} of ${data.signals.length} signals alerting or unknown.`
            : `All ${data.signals.length} signals observed within their threshold.`}{" "}
          Counts cover the last {Math.round(data.window_seconds / 3600)} hours. A successful
          response is not outcome evidence.
        </Typography>
        <TableContainer component={Paper} variant="outlined">
          <Table size="small" aria-label={`Signals for journey ${data.journey}`}>
            <TableHead>
              <TableRow>
                <TableCell scope="col">Signal</TableCell>
                <TableCell scope="col">State</TableCell>
                <TableCell scope="col">Requests</TableCell>
                <TableCell scope="col">Acceptances</TableCell>
                <TableCell scope="col">Outcomes</TableCell>
                <TableCell scope="col">State age</TableCell>
                <TableCell scope="col">Alert owner</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {data.signals.map((signal) => (
                <SignalRow key={signal.signal_name} signal={signal} />
              ))}
            </TableBody>
          </Table>
        </TableContainer>
        <Typography variant="body2">
          Dropped events (reason only):{" "}
          {data.drops.length === 0
            ? "none recorded"
            : data.drops.map((d) => `${d.reason}: ${d.count}`).join(", ")}
        </Typography>
      </Box>
    );
  }

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 3 }}>
      <PageHeader
        title="Operational signals"
        description="Approved, redacted signals per critical journey. Absence is never healthy."
      />
      <PolicySetupLinks links={PLATFORM_POLICY_LINKS} />
      {online && <OnlineOnlyNotice offline={false} />}
      <Box component="form" onSubmit={submit} sx={{ display: "flex", gap: 2, alignItems: "flex-start" }}>
        <TextField
          label="Journey id"
          value={draft}
          onChange={(e) => setDraft(e.target.value.trim())}
          error={draftInvalid}
          helperText={draftInvalid ? "Use lower-case letters, digits, dot, dash or underscore." : "For example: login"}
          size="small"
          inputProps={{ maxLength: 64, autoCapitalize: "none", spellCheck: false }}
        />
        <Button type="submit" variant="contained" disabled={!online || !isValidJourney(draft)}>
          Show signals
        </Button>
      </Box>
      {body}
    </Box>
  );
};

export default SignalDashboard;
