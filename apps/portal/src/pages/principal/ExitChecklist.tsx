/**
 * Staff exit checklist (FEATURE-30 FR-013, FR-017). Schedules an exit fence
 * and shows each work item (grants, sessions, assets, handover, retention,
 * payroll recovery) with its own status. Status is always text plus an icon,
 * never colour alone. Payslip access and payroll recovery are shown as kept.
 */
import { type ReactNode, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate, useParams } from "react-router-dom";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import List from "@mui/material/List";
import ListItem from "@mui/material/ListItem";
import ListItemIcon from "@mui/material/ListItemIcon";
import ListItemText from "@mui/material/ListItemText";
import Skeleton from "@mui/material/Skeleton";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import CheckCircleOutline from "@mui/icons-material/CheckCircleOutline";
import ErrorOutline from "@mui/icons-material/ErrorOutline";
import HourglassEmpty from "@mui/icons-material/HourglassEmpty";
import LockOutlined from "@mui/icons-material/LockOutlined";
import OpenInNew from "@mui/icons-material/OpenInNew";
import { useAuth } from "@/contexts/AuthContext";
import { useOnlineStatus } from "@/hooks/useOnlineStatus";
import {
  checkOperations,
  correlationId,
  type ExitChecklist as ExitChecklistData,
  type ExitItemState,
  type ExitWorkItem,
  getExit,
  refusalMessage,
  scheduleExit,
  toIsoInstant,
} from "./accessCapabilities";

export const EXIT_ITEM_LABEL: Record<ExitWorkItem["kind"], string> = {
  GRANTS: "Access grants",
  SESSIONS: "Signed-in sessions",
  ASSETS: "Assets",
  HANDOVER: "Handover",
  RETENTION: "Records retention",
  PAYROLL_RECOVERY: "Payslip access and payroll recovery",
};

export const EXIT_STATE_TEXT: Record<ExitItemState, string> = {
  PENDING: "Waiting",
  DONE: "Done",
  FAILED: "Failed - will be retried",
  PRESERVED: "Kept - authorized access stays",
  OPEN_ELSEWHERE: "Open - tracked outside access",
};

const STATE_ICON: Record<ExitItemState, typeof CheckCircleOutline> = {
  PENDING: HourglassEmpty,
  DONE: CheckCircleOutline,
  FAILED: ErrorOutline,
  PRESERVED: LockOutlined,
  OPEN_ELSEWHERE: OpenInNew,
};

const FENCE_TEXT: Record<ExitChecklistData["status"], string> = {
  SCHEDULED: "Scheduled",
  FENCED: "Access fenced",
  ATTENTION: "Needs attention: the person who scheduled this exit can no longer fence it",
};

export function ExitChecklistView({ exit }: { exit: ExitChecklistData }) {
  return (
    <Stack spacing={2}>
      <Typography variant="body1">
        Exit takes effect {new Date(exit.effective_at).toLocaleString()}. Status: {FENCE_TEXT[exit.status] ?? exit.status}.
      </Typography>
      <Typography variant="body2">
        Employment, academic and financial history are kept. Each item below is tracked on its own.
      </Typography>
      <List aria-label="Exit work items">
        {exit.items.map((item) => {
          const Icon = STATE_ICON[item.state] ?? HourglassEmpty;
          const text = EXIT_STATE_TEXT[item.state] ?? item.state;
          return (
            <ListItem key={item.kind} data-testid={`exit-item-${item.kind}`}>
              <ListItemIcon>
                <Icon aria-hidden="true" />
              </ListItemIcon>
              <ListItemText
                primary={EXIT_ITEM_LABEL[item.kind] ?? item.kind}
                secondary={`${text}${item.detail ? ` (${item.detail})` : ""}`}
              />
            </ListItem>
          );
        })}
      </List>
    </Stack>
  );
}

function ScheduleExitForm({ organizationId }: { organizationId: string }) {
  const navigate = useNavigate();
  const online = useOnlineStatus();
  const [intentId, setIntentId] = useState(() => crypto.randomUUID());
  const [principalId, setPrincipalId] = useState("");
  const [effective, setEffective] = useState("");
  const [sending, setSending] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const effectiveAt = toIsoInstant(effective);
  const ready = /^[0-9a-f-]{36}$/i.test(principalId.trim()) && Boolean(effectiveAt);

  const submit = async () => {
    if (!online) return setFailure("Access changes need a connection.");
    if (!ready || !effectiveAt) return;
    setSending(true);
    setFailure(null);
    try {
      const result = await scheduleExit({
        intent_id: intentId,
        principal_id: principalId.trim(),
        organization_id: organizationId,
        effective_at: effectiveAt,
      });
      void navigate(`/principal/access/exits/${result.fence.id}`);
    } catch (error) {
      const lost = !(error as { response?: unknown })?.response;
      if (!lost) setIntentId(crypto.randomUUID());
      const ref = correlationId(error);
      setFailure(
        (lost ? "We could not confirm the exit. Send again: it is scheduled at most once." : refusalMessage(error)) +
          (ref ? ` Reference: ${ref}` : ""),
      );
    } finally {
      setSending(false);
    }
  };

  return (
    <Stack spacing={2} sx={{ maxWidth: 480 }}>
      {!online && <Alert severity="warning">Access changes need a connection.</Alert>}
      <TextField label="Person leaving (user id)" value={principalId} onChange={(e) => setPrincipalId(e.target.value)} />
      <TextField
        label="Exit takes effect"
        type="datetime-local"
        value={effective}
        onChange={(e) => setEffective(e.target.value)}
        InputLabelProps={{ shrink: true }}
        helperText="Access at this school is fenced at this time; payslip access and payroll recovery stay."
      />
      {failure && <Alert severity="error" role="alert">{failure}</Alert>}
      <Box>
        <Button variant="contained" onClick={() => { void submit(); }} disabled={!ready || sending}>Schedule exit</Button>
      </Box>
    </Stack>
  );
}

export default function ExitChecklist() {
  const { exitId } = useParams<{ exitId: string }>();
  const { getCurrentOrganizationId } = useAuth();
  const organizationId = getCurrentOrganizationId();
  const online = useOnlineStatus();
  const scheduling = exitId === "new";

  const canFence = useQuery({
    queryKey: ["access-decisions", organizationId, "access.exit.fence"],
    enabled: scheduling && Boolean(organizationId),
    staleTime: 0,
    queryFn: () => checkOperations(["access.exit.fence"], organizationId),
  });
  const exit = useQuery({
    queryKey: ["access-exit", organizationId, exitId],
    enabled: !scheduling && Boolean(exitId && organizationId),
    retry: false,
    refetchInterval: (q) => (q.state.data?.status === "SCHEDULED" ? 30_000 : false),
    queryFn: () => getExit(exitId as string, organizationId as string),
  });

  let body: ReactNode;
  if (scheduling) {
    if (canFence.isLoading) body = <Skeleton variant="rectangular" height={160} aria-label="Loading" />;
    else if (canFence.data?.["access.exit.fence"]?.allowed === true && organizationId) {
      body = <ScheduleExitForm organizationId={organizationId} />;
    } else body = <Alert severity="warning">You cannot schedule exits at this school.</Alert>;
  } else if (!online && !exit.data) {
    body = <Alert severity="warning">Access changes need a connection.</Alert>;
  } else if (exit.isLoading) {
    body = <Skeleton variant="rectangular" height={240} aria-label="Loading exit checklist" />;
  } else if (exit.isError || !exit.data) {
    const ref = correlationId(exit.error);
    body = <Alert severity="error">This exit is not available to you.{ref ? ` Reference: ${ref}` : ""}</Alert>;
  } else {
    body = <ExitChecklistView exit={exit.data} />;
  }

  return (
    <Box sx={{ p: 3 }}>
      <Typography variant="h5" component="h1" sx={{ mb: 2 }}>
        {scheduling ? "Schedule a staff exit" : "Staff exit checklist"}
      </Typography>
      {body}
    </Box>
  );
}
