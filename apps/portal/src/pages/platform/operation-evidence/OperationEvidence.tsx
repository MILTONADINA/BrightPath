/**
 * Feature 55 US-55.3 / US-55.4 - reviewer view of operation evidence and
 * completion. Keyset pages of at most 100 operations from
 * GET /audit/operation-evidence; every verdict is the backend evaluator's.
 * Feature 55 US-55.5: the rostered platform operator also records a result
 * digest for the running build (OperationEvidenceRecorder). Nothing on this
 * screen approves or enables an operation.
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import Alert from "@mui/material/Alert";
import AlertTitle from "@mui/material/AlertTitle";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import CircularProgress from "@mui/material/CircularProgress";
import FormControl from "@mui/material/FormControl";
import InputLabel from "@mui/material/InputLabel";
import MenuItem from "@mui/material/MenuItem";
import Paper from "@mui/material/Paper";
import Select from "@mui/material/Select";
import Typography from "@mui/material/Typography";
import { useOnlineStatus } from "@/hooks/useOnlineStatus";
import { OperationEvidenceRecorder } from "./OperationEvidenceRecorder";
import { OperationEvidenceTable } from "./OperationEvidenceTable";
import {
  PAGE_SIZES,
  classifyEvidenceFailure,
  fetchEvidencePage,
  sortVerdicts,
  type EvidenceFailure,
  type EvidencePage,
  type SortDirection,
  type SortKey,
} from "./operation-evidence-api";

const FAILURE_COPY: Record<
  EvidenceFailure,
  { severity: "error" | "warning" | "info"; title: string; body: string }
> = {
  offline: {
    severity: "warning",
    title: "You are offline",
    body: "Operation evidence is read live from the server and is not stored on this device. Reconnect to review it.",
  },
  denied: {
    severity: "info",
    title: "Access not granted",
    body: "Operation evidence is for a platform operator the signed roster names for it. Your account does not hold that duty.",
  },
  rate_limited: {
    severity: "warning",
    title: "Too many requests",
    body: "Please wait a moment before loading more evidence.",
  },
  disabled: {
    severity: "info",
    title: "Not enabled",
    body: "Operation evidence is not enabled in this release.",
  },
  error: {
    severity: "error",
    title: "Operation evidence unavailable",
    body: "The evidence could not be loaded. Try again.",
  },
};

type State =
  | { kind: "loading" }
  | { kind: "failed"; failure: EvidenceFailure }
  | { kind: "loaded"; page: EvidencePage };

export default function OperationEvidence() {
  const online = useOnlineStatus();
  const [pageSize, setPageSize] = useState<number>(25);
  // Keyset stack: cursors[i] is the `after` value that produced page i.
  const [cursors, setCursors] = useState<Array<string | null>>([null]);
  const [state, setState] = useState<State>({ kind: "loading" });
  const [sortKey, setSortKey] = useState<SortKey>("operation_id");
  const [direction, setDirection] = useState<SortDirection>("asc");
  const after = cursors[cursors.length - 1];
  const [admitted, setAdmitted] = useState(false);

  const load = useCallback(async () => {
    if (!online) {
      setState({ kind: "failed", failure: "offline" });
      return;
    }
    setState({ kind: "loading" });
    try {
      setState({ kind: "loaded", page: await fetchEvidencePage(pageSize, after) });
      setAdmitted(true);
    } catch (error) {
      setState({ kind: "failed", failure: classifyEvidenceFailure(error) });
    }
  }, [online, pageSize, after]);

  useEffect(() => {
    void load();
  }, [load]);

  const rows = useMemo(
    () =>
      state.kind === "loaded"
        ? sortVerdicts(state.page.data, sortKey, direction)
        : [],
    [state, sortKey, direction],
  );

  const onSort = (key: SortKey) => {
    if (key === sortKey) setDirection(direction === "asc" ? "desc" : "asc");
    else {
      setSortKey(key);
      setDirection("asc");
    }
  };

  const incomplete = rows.filter((r) => r.completion !== "complete").length;

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 3 }}>
      <Box>
        <Typography variant="h5" component="h1">
          Operation evidence
        </Typography>
        <Typography variant="body2" color="text.secondary">
          An operation is complete only when requirement, acceptance criterion,
          decision, implementation, independent evidence, production signal and
          recovery control are all present for the current artifact. A passing
          controller test or a green build does not complete it.
        </Typography>
      </Box>

      <Alert severity="info" role="note" data-testid="evidence-publishing-unavailable">
        Publishing evidence is not available. It is not yet decided who owns the server pipeline that
        identifies the running build and checks a retained result.
      </Alert>

      <Box sx={{ display: "flex", gap: 2, alignItems: "center", flexWrap: "wrap" }}>
        <FormControl size="small" sx={{ minWidth: 140 }}>
          <InputLabel id="evidence-page-size">Per page</InputLabel>
          <Select
            labelId="evidence-page-size"
            label="Per page"
            value={pageSize}
            onChange={(event) => {
              setPageSize(Number(event.target.value));
              setCursors([null]);
            }}
          >
            {PAGE_SIZES.map((size) => (
              <MenuItem key={size} value={size} sx={{ minHeight: 24 }}>
                {size}
              </MenuItem>
            ))}
          </Select>
        </FormControl>
        <Button
          variant="outlined"
          disabled={cursors.length <= 1 || state.kind === "loading"}
          onClick={() => setCursors(cursors.slice(0, -1))}
          sx={{ minHeight: 24, minWidth: 24 }}
        >
          Previous page
        </Button>
        <Button
          variant="outlined"
          disabled={
            state.kind !== "loaded" || state.page.next_cursor === null
          }
          onClick={() => {
            if (state.kind === "loaded" && state.page.next_cursor)
              setCursors([...cursors, state.page.next_cursor]);
          }}
          sx={{ minHeight: 24, minWidth: 24 }}
        >
          Next page
        </Button>
      </Box>

      {state.kind === "loading" && (
        <Box role="status" aria-busy="true" sx={{ display: "flex", gap: 1, alignItems: "center" }}>
          <CircularProgress size={20} />
          <Typography>Loading operation evidence…</Typography>
        </Box>
      )}
      {state.kind === "failed" && (
        <Alert
          severity={FAILURE_COPY[state.failure].severity}
          data-state={state.failure}
          action={
            state.failure === "error" || state.failure === "rate_limited" ? (
              <Button color="inherit" size="small" onClick={() => void load()} sx={{ minHeight: 24 }}>
                Retry
              </Button>
            ) : undefined
          }
        >
          <AlertTitle>{FAILURE_COPY[state.failure].title}</AlertTitle>
          {FAILURE_COPY[state.failure].body}
        </Alert>
      )}
      {state.kind === "loaded" && (
        <Paper variant="outlined" sx={{ p: 2, display: "flex", flexDirection: "column", gap: 2 }}>
          {!state.page.artifact_bound && (
            <Alert severity="warning" data-state="unbound">
              This build names no commit, so nothing can be recorded and no
              operation can be accepted or complete.
            </Alert>
          )}
          {rows.length === 0 ? (
            <Typography data-state="empty" color="text.secondary">
              No operation evidence has been recorded yet.
            </Typography>
          ) : (
            <>
              <Typography variant="body2" role="status" aria-live="polite">
                {rows.length} operations on this page, {incomplete} incomplete.
              </Typography>
              <OperationEvidenceTable
                rows={rows}
                sortKey={sortKey}
                direction={direction}
                onSort={onSort}
              />
            </>
          )}
        </Paper>
      )}
      {/* Stays mounted once the server has admitted the person, so a reload
          of the table never drops a choice or a pending intent. */}
      {admitted && <OperationEvidenceRecorder onRecorded={() => void load()} />}
    </Box>
  );
}
