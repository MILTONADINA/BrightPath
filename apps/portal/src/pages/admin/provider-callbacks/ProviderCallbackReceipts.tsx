/**
 * Feature 55 US-55.1 - operator receipt lookup and reconciliation.
 *
 * The API offers a receipt read by id and a reconcile action, but no
 * receipts LIST endpoint, so this screen looks one receipt up by id (an open
 * question records the missing list). Loading, empty, error, offline (no
 * local queue), denied (the deny-by-default state until OWNER-GRANT-001) and
 * provider-degraded are distinct states; reconcile results are announced in
 * a polite live region.
 */
import { useState } from "react";
import Alert from "@mui/material/Alert";
import AlertTitle from "@mui/material/AlertTitle";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import CircularProgress from "@mui/material/CircularProgress";
import Paper from "@mui/material/Paper";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableRow from "@mui/material/TableRow";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { useOnlineStatus } from "@/hooks/useOnlineStatus";
import { ReconcileReceiptForm } from "./ReconcileReceiptForm";
import {
  FAILURE_COPY,
  classifyCallbackFailure,
  fetchReceipt,
  isReceiptId,
  receiptAge,
  reconcileReceipt,
  type CallbackFailure,
  type CallbackReceipt,
} from "./provider-callbacks-api";

type View =
  | { kind: "empty" }
  | { kind: "loading" }
  | { kind: "failed"; failure: CallbackFailure }
  | { kind: "loaded"; receipt: CallbackReceipt };

function FailureAlert({ failure }: { failure: CallbackFailure }) {
  const copy = FAILURE_COPY[failure];
  return (
    <Alert severity={copy.severity} data-state={failure}>
      <AlertTitle>{copy.title}</AlertTitle>
      {copy.body}
    </Alert>
  );
}

function ReceiptFacts({ receipt }: { receipt: CallbackReceipt }) {
  const outcome = Object.keys(receipt.retained_result ?? {}).length
    ? Object.entries(receipt.retained_result)
        .map(([k, v]) => `${k}: ${String(v)}`)
        .join(", ")
    : "None recorded";
  const rows: Array<[string, string]> = [
    ["Event state", receipt.state],
    ["Age", receiptAge(receipt.received_at)],
    ["Received", new Date(receipt.received_at).toLocaleString()],
    ["Outcome", outcome],
    ["Provider operation", receipt.provider_operation],
    ["Environment", receipt.environment],
    ["Duplicates acknowledged", String(receipt.duplicate_count)],
    ["Open reconciliations", String(receipt.open_reconciliations)],
    ["Version", String(receipt.version)],
  ];
  return (
    <Table size="small" aria-label="Receipt details">
      <TableBody>
        {rows.map(([label, value]) => (
          <TableRow key={label}>
            <TableCell component="th" scope="row" sx={{ fontWeight: 600 }}>
              {label}
            </TableCell>
            <TableCell>{value}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

export default function ProviderCallbackReceipts() {
  const online = useOnlineStatus();
  const [receiptId, setReceiptId] = useState("");
  const [view, setView] = useState<View>({ kind: "empty" });
  const [submitting, setSubmitting] = useState(false);
  const [announcement, setAnnouncement] = useState("");
  const [reconcileFailure, setReconcileFailure] =
    useState<CallbackFailure | null>(null);

  const idValid = isReceiptId(receiptId);

  const lookUp = async () => {
    if (!idValid || !online) return;
    setView({ kind: "loading" });
    setReconcileFailure(null);
    try {
      setView({ kind: "loaded", receipt: await fetchReceipt(receiptId) });
    } catch (error) {
      setView({ kind: "failed", failure: classifyCallbackFailure(error) });
    }
  };

  const reconcile = async (
    receipt: CallbackReceipt,
    input: Parameters<typeof reconcileReceipt>[1],
  ) => {
    if (!online) {
      setReconcileFailure("offline");
      return;
    }
    setSubmitting(true);
    setReconcileFailure(null);
    setAnnouncement("");
    try {
      await reconcileReceipt(receipt.id, input);
      setAnnouncement(
        `Reconciliation recorded for receipt ${receipt.id} as ${input.outcome}.`,
      );
      try {
        setView({ kind: "loaded", receipt: await fetchReceipt(receipt.id) });
      } catch {
        // The reconcile committed; a failed refresh must not hide that.
      }
    } catch (error) {
      const failure = classifyCallbackFailure(error);
      setReconcileFailure(failure);
      setAnnouncement(`Reconciliation not recorded: ${FAILURE_COPY[failure].title}.`);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 3 }}>
      <Box>
        <Typography variant="h5" component="h1">
          Provider callback receipts
        </Typography>
        <Typography variant="body2" color="text.secondary">
          Look up a durable provider receipt and record a reconciliation
          outcome. Reconciling never repeats or applies a provider effect.
        </Typography>
      </Box>

      {!online && <FailureAlert failure="offline" />}

      <Paper variant="outlined" sx={{ p: 2 }}>
        <Box
          component="form"
          role="search"
          aria-label="Find a receipt"
          onSubmit={(event) => {
            event.preventDefault();
            void lookUp();
          }}
          sx={{ display: "flex", gap: 2, flexWrap: "wrap", alignItems: "flex-start" }}
        >
          <TextField
            label="Receipt id"
            size="small"
            value={receiptId}
            onChange={(event) => setReceiptId(event.target.value)}
            error={receiptId.length > 0 && !idValid}
            helperText={
              receiptId.length > 0 && !idValid
                ? "Enter the receipt's UUID."
                : " "
            }
            sx={{ minWidth: 340 }}
          />
          <Button
            type="submit"
            variant="contained"
            disabled={!idValid || !online || view.kind === "loading"}
            sx={{ minHeight: 24, minWidth: 24, mt: 0.25 }}
          >
            Look up
          </Button>
        </Box>
      </Paper>

      {view.kind === "empty" && (
        <Typography data-state="empty" color="text.secondary">
          No events waiting for reconciliation. Enter a receipt id to review
          one.
        </Typography>
      )}
      {view.kind === "loading" && (
        <Box role="status" aria-busy="true" sx={{ display: "flex", gap: 1, alignItems: "center" }}>
          <CircularProgress size={20} />
          <Typography>Loading receipt…</Typography>
        </Box>
      )}
      {view.kind === "failed" && <FailureAlert failure={view.failure} />}
      {view.kind === "loaded" && (
        <Paper variant="outlined" sx={{ p: 2, display: "flex", flexDirection: "column", gap: 2 }}>
          <ReceiptFacts receipt={view.receipt} />
          {reconcileFailure && <FailureAlert failure={reconcileFailure} />}
          <ReconcileReceiptForm
            key={`${view.receipt.id}:${view.receipt.version}`}
            receipt={view.receipt}
            disabled={!online}
            submitting={submitting}
            onSubmit={(input) => void reconcile(view.receipt, input)}
          />
        </Paper>
      )}

      <Box role="status" aria-live="polite" aria-atomic="true" sx={{ minHeight: 24 }}>
        {announcement}
      </Box>
    </Box>
  );
}
