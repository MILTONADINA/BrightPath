/**
 * Feature 55 US-55.5: pick an operation from the catalogue, see its records and
 * what is missing, and record one result digest for the running build.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import MenuItem from "@mui/material/MenuItem";
import Paper from "@mui/material/Paper";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import {
  EVIDENCE_KINDS,
  LINK_KINDS,
  fetchCatalogue,
  fetchRecords,
  fileDigest,
  refusalText,
  type CataloguePage,
  type OperationRecords,
  type RecordBody,
} from "./operator-evidence-api";
import { backendApi } from "@/lib/api/backend-api-client";

const words = (value: string) => value.replace(/_/g, " ");

export function OperationEvidenceRecorder({ onRecorded }: { onRecorded: () => void }) {
  const [cursors, setCursors] = useState<Array<string | null>>([null]);
  const [catalogue, setCatalogue] = useState<CataloguePage | null>(null);
  const [operation, setOperation] = useState("");
  const [detail, setDetail] = useState<OperationRecords | null>(null);
  const [linkKind, setLinkKind] = useState<string>("requirement");
  const [evidenceKind, setEvidenceKind] = useState<string>(EVIDENCE_KINDS[0]);
  const [digest, setDigest] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ severity: "success" | "error" | "warning"; text: string } | null>(null);
  // One intent for one content, kept through step-up, a lost answer and an undone edit.
  const intents = useRef(new Map<string, string>());
  const after = cursors[cursors.length - 1];

  useEffect(() => {
    let live = true;
    setCatalogue(null);
    fetchCatalogue(after).then(
      (page) => live && setCatalogue(page),
      () => live && setMessage({ severity: "error", text: "The operation list could not be loaded." }),
    );
    return () => {
      live = false;
    };
  }, [after]);

  const wanted = useRef("");
  const loadDetail = useCallback(async (id: string) => {
    wanted.current = id;
    setDetail(null);
    try {
      const next = await fetchRecords(id);
      if (wanted.current === id) setDetail(next);
    } catch {
      setMessage({ severity: "error", text: "The records of this operation could not be loaded." });
    }
  }, []);

  const evidence = linkKind === "evidence" ? evidenceKind : null;
  const superseded = detail?.records.find(
    (r) => r.current_build && r.link_kind === linkKind && r.evidence_kind === evidence,
  );

  const record = async () => {
    if (!detail || !digest) return;
    const content = JSON.stringify([operation, linkKind, evidence, digest, superseded?.id ?? null]);
    const intentId = intents.current.get(content) ?? crypto.randomUUID();
    intents.current.set(content, intentId);
    setBusy(true);
    setMessage(null);
    try {
      await backendApi.post("/audit/operation-evidence/records", {
        intent_id: intentId,
        operation_id: operation,
        link_kind: linkKind,
        ...(evidence ? { evidence_kind: evidence } : {}),
        result_digest: digest,
        ...(superseded ? { supersedes_id: superseded.id } : {}),
      } satisfies RecordBody, { headers: { "Idempotency-Key": intentId } });
      setMessage({ severity: "success", text: "Recorded for the running build." });
      await loadDetail(operation);
      onRecorded();
    } catch (error) {
      const refusal = refusalText(error);
      setMessage(
        refusal
          ? { severity: "error", text: refusal }
          : { severity: "warning", text: "No answer from the server. Press record again to check; it is not recorded twice." },
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <Paper variant="outlined" sx={{ p: 2, display: "flex", flexDirection: "column", gap: 2 }}>
      <Typography variant="h6" component="h2">Record evidence</Typography>
      <TextField
        select
        label="Operation"
        value={catalogue?.data.includes(operation) ? operation : ""}
        disabled={!catalogue || busy}
        onChange={(event) => {
          setOperation(event.target.value);
          setMessage(null);
          void loadDetail(event.target.value);
        }}
      >
        {(catalogue?.data ?? []).map((id) => (
          <MenuItem key={id} value={id}>{id}</MenuItem>
        ))}
      </TextField>
      <Box sx={{ display: "flex", gap: 2 }}>
        <Button disabled={cursors.length <= 1} onClick={() => setCursors(cursors.slice(0, -1))}>
          Earlier operations
        </Button>
        <Button
          disabled={!catalogue?.next_cursor}
          onClick={() => catalogue?.next_cursor && setCursors([...cursors, catalogue.next_cursor])}
        >
          More operations
        </Button>
      </Box>
      {detail && (
        <>
          <Box component="ul" aria-label="Links by kind" sx={{ m: 0 }}>
            {LINK_KINDS.map((kind) => (
              <li key={kind}>{words(kind)}: {detail.verdict.links[kind] ?? "missing"}</li>
            ))}
            {Object.entries(detail.verdict.evidence).map(([kind, status]) => (
              <li key={kind}>{words(kind)} evidence: {status}</li>
            ))}
          </Box>
          <TextField select label="Link kind" value={linkKind} disabled={busy} onChange={(e) => setLinkKind(e.target.value)}>
            {LINK_KINDS.map((kind) => (
              <MenuItem key={kind} value={kind}>{words(kind)}</MenuItem>
            ))}
          </TextField>
          {linkKind === "evidence" && (
            <TextField select label="Evidence kind" value={evidenceKind} disabled={busy} onChange={(e) => setEvidenceKind(e.target.value)}>
              {EVIDENCE_KINDS.map((kind) => (
                <MenuItem key={kind} value={kind}>{words(kind)}</MenuItem>
              ))}
            </TextField>
          )}
          <Button variant="outlined" component="label" disabled={busy}>
            Choose result file
            <input
              hidden
              type="file"
              aria-label="Result file"
              onChange={(event) => {
                const file = event.target.files?.[0];
                setDigest("");
                if (file) void fileDigest(file).then(setDigest);
              }}
            />
          </Button>
          <Typography variant="body2">
            {digest ? `Digest ${digest}` : "Only the file's SHA-256 digest is sent. The file stays on this device."}
          </Typography>
          {superseded && (
            <Alert severity="info">This supersedes the record of {superseded.recorded_at.slice(0, 10)}.</Alert>
          )}
          {!detail.build_identified && (
            <Alert severity="warning">The running build names no commit, so nothing can be recorded.</Alert>
          )}
          <Button variant="contained" disabled={busy || !digest || !detail.build_identified} onClick={() => void record()}>
            Record
          </Button>
        </>
      )}
      {message && <Alert severity={message.severity}>{message.text}</Alert>}
    </Paper>
  );
}
