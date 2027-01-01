/**
 * Feature 31 US-31.8: choose an issued run, see who receives it and why not,
 * draft, release as a second person, read the outcome per learner.
 */
import { useEffect, useRef, useState } from "react";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import List from "@mui/material/List";
import ListItemButton from "@mui/material/ListItemButton";
import ListItemText from "@mui/material/ListItemText";
import Typography from "@mui/material/Typography";
import { backendApi } from "@/lib/api/backend-api-client";
import { ReleaseOutcomes } from "./ReleaseOutcomes";
import { Pager } from "./Pager";
import {
  fetchRecipients,
  fetchRuns,
  reasonText,
  refusalText,
  type Recipients,
  type Run,
} from "./release-api";

const keyOf = (run: Run) => `${run.organization_id}:${run.term_id}:${run.class_section_id}`;

export default function ReportCardReleasePage() {
  const [runCursors, setRunCursors] = useState<Array<string | null>>([null]);
  const [runs, setRuns] = useState<{ data: Run[]; next_cursor: string | null } | null>(null);
  const [run, setRun] = useState<Run | null>(null);
  const [cursors, setCursors] = useState<Array<string | null>>([null]);
  const [page, setPage] = useState<Recipients | null>(null);
  const [reload, setReload] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ severity: "success" | "error" | "warning"; text: string } | null>(null);
  // One intent for one act and content, kept through step-up and a lost answer.
  const intents = useRef(new Map<string, string>());
  const runAfter = runCursors[runCursors.length - 1];
  const after = cursors[cursors.length - 1];

  useEffect(() => {
    let live = true;
    setRuns(null);
    fetchRuns(runAfter).then(
      (next) => live && setRuns(next),
      () => live && setMessage({ severity: "error", text: "The runs could not be loaded." }),
    );
    return () => {
      live = false;
    };
  }, [runAfter]);

  useEffect(() => {
    let live = true;
    setPage(null);
    if (!run) return;
    fetchRecipients(run, after).then(
      (next) => live && setPage(next),
      () => live && setMessage({ severity: "error", text: "The run could not be loaded." }),
    );
    return () => {
      live = false;
    };
  }, [run, after, reload]);

  const act = async (url: string, content: Record<string, string>, done: string) => {
    const key = JSON.stringify([url, content]);
    const intentId = intents.current.get(key) ?? crypto.randomUUID();
    intents.current.set(key, intentId);
    setBusy(true);
    setMessage(null);
    try {
      await backendApi.post(url, { ...content, intent_id: intentId }, {
        headers: { "Idempotency-Key": intentId },
      });
      setMessage({ severity: "success", text: done });
      setReload((n) => n + 1);
    } catch (error) {
      const refusal = refusalText(error);
      setMessage(
        refusal
          ? { severity: "error", text: refusal }
          : { severity: "warning", text: "No answer from the server. Press again to check; it is not done twice." },
      );
      if (refusal) setReload((n) => n + 1);
    } finally {
      setBusy(false);
    }
  };

  const draft = page?.draft;
  const releasable = draft?.state === "DRAFT" && draft.version === page?.version;

  return (
    <Box sx={{ p: 3, display: "flex", flexDirection: "column", gap: 2 }}>
      <Typography variant="h4" component="h1">Report card release</Typography>
      <Alert severity="info">
        Sending is switched off. A release records who would receive each report card; nothing is sent.
      </Alert>
      {runs && runs.data.length === 0 && <Typography>No issued report cards at your school.</Typography>}
      <List aria-label="Issued runs">
        {(runs?.data ?? []).map((item) => (
          <ListItemButton
            key={keyOf(item)}
            selected={run !== null && keyOf(run) === keyOf(item)}
            disabled={busy}
            onClick={() => {
              setRun(item);
              setCursors([null]);
              setMessage(null);
            }}
          >
            <ListItemText primary={`${item.class_section_name}, ${item.term_name}`} />
          </ListItemButton>
        ))}
      </List>
      <Pager label="runs" cursors={runCursors} next={runs?.next_cursor ?? null} onChange={setRunCursors} />
      {message && <Alert severity={message.severity}>{message.text}</Alert>}
      {run && page && (
        <>
          <Typography variant="h6" component="h2">{`${page.learner_count} learners`}</Typography>
          <Typography variant="body2" color="text.secondary">
            Only guardians linked to the learner at this school are listed. A guardian link recorded at another school receives nothing.
          </Typography>
          <List aria-label="Learners">
            {page.data.map((learner) => (
              <ListItemText
                key={learner.student_id}
                primary={learner.name ?? "Removed learner"}
                secondary={
                  [
                    reasonText(learner.reason),
                    ...learner.guardians.map(
                      (g) => `${g.name}: ${g.receives ? "receives it" : reasonText(g.reason)}`,
                    ),
                  ]
                    .filter(Boolean)
                    .join(". ")
                }
              />
            ))}
          </List>
          <Pager label="learners" cursors={cursors} next={page.next_cursor} onChange={setCursors} />
          {releasable && draft.drafted_by_you && (
            <Alert severity="info">Your draft waits for another person to release it.</Alert>
          )}
          <Box sx={{ display: "flex", gap: 2 }}>
            {!releasable && (
              <Button
                variant="outlined"
                disabled={busy}
                onClick={() =>
                  void act(
                    "/report-cards/releases/drafts",
                    {
                      term_id: run.term_id,
                      class_section_id: run.class_section_id,
                      version: page.version,
                    },
                    "Draft saved. Another person releases it.",
                  )
                }
              >
                {draft?.state === "RELEASED" ? "Draft another release" : "Draft release"}
              </Button>
            )}
            {releasable && !draft.drafted_by_you && (
              <Button
                variant="contained"
                disabled={busy}
                onClick={() =>
                  void act(
                    `/report-cards/releases/drafts/${draft.id}/release`,
                    { version: draft.version },
                    "Released.",
                  )
                }
              >
                Release
              </Button>
            )}
          </Box>
          {draft?.state === "RELEASED" && (
            <ReleaseOutcomes key={draft.id} releaseId={draft.id} />
          )}
        </>
      )}
    </Box>
  );
}
