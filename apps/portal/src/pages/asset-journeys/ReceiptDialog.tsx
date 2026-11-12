/**
 * US-58.1 inspected receipt dialog. Records one delivery against one
 * commitment and shows the exact ordered / received / refused / excess
 * quantities with units and the order and delivery references the server
 * kept. A duplicate delivery note returns the first receipt and says so.
 * Receiving goods never implies payment; nothing here shows a paid state.
 */
import { useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import MenuItem from "@mui/material/MenuItem";
import Stack from "@mui/material/Stack";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableRow from "@mui/material/TableRow";
import TextField from "@mui/material/TextField";
import {
  ASJ_QUANTITY_PATTERN,
  asjErrorMessage,
  formatAsjQuantity,
  isAsjDisabled,
  recordAsjReceipt,
  stableIntent,
  type AsjCommitment,
  type AsjReceiptInput,
  type AsjReceiptLine,
  type AsjReceiptResult,
} from "@/lib/api/asset-journeys";

export interface ReceiptDialogProps {
  open: boolean;
  onClose: () => void;
  organizationId: string;
  online: boolean;
  /** Commitment recorded earlier in this session; when absent the id is typed in. */
  commitment: AsjCommitment | null;
  onRecorded?: (result: AsjReceiptResult) => void;
}

const lineKind = (l: AsjReceiptLine) => l.kind ?? l.line_kind;
const linesOf = (r: AsjReceiptResult, kind: string) => r.lines.filter((l) => lineKind(l) === kind);

function formatWhen(iso: string | undefined): string {
  const t = iso ? Date.parse(iso) : NaN;
  return Number.isFinite(t) ? new Date(t).toLocaleString() : "an earlier date";
}

/** `datetime-local` wants school-local wall time, not UTC. */
function localDateTimeInput(d: Date): string {
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

export default function ReceiptDialog({ open, onClose, organizationId, online, commitment, onRecorded }: ReceiptDialogProps) {
  const intent = useRef<{ digest: string; id: string } | null>(null);
  const [form, setForm] = useState({
    commitmentId: commitment?.id ?? "",
    unit: commitment?.unit ?? "",
    deliveryRef: "",
    deliveredQuantity: "",
    refusedQuantity: "",
    refusalReason: "",
    excessPolicy: "REFUSE" as "REFUSE" | "ACCEPT_EXCESS",
    excessReason: "",
    receivedAt: localDateTimeInput(new Date()),
  });
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  const payload: AsjReceiptInput = {
    organizationId,
    commitmentId: (commitment?.id ?? form.commitmentId).trim(),
    deliveryRef: form.deliveryRef.trim(),
    deliveredQuantity: form.deliveredQuantity.trim(),
    unit: (commitment?.unit ?? form.unit).trim(),
    receivedAt: Number.isFinite(Date.parse(form.receivedAt)) ? new Date(form.receivedAt).toISOString() : "",
    excessPolicy: form.excessPolicy,
    ...(form.refusedQuantity.trim() ? { refusedQuantity: form.refusedQuantity.trim() } : {}),
    ...(form.refusalReason.trim() ? { refusalReason: form.refusalReason.trim() } : {}),
    ...(form.excessReason.trim() ? { excessReason: form.excessReason.trim() } : {}),
  };
  const deliveredOk = ASJ_QUANTITY_PATTERN.test(payload.deliveredQuantity);
  const refusedOk = !payload.refusedQuantity || ASJ_QUANTITY_PATTERN.test(payload.refusedQuantity);
  const excessOk = form.excessPolicy === "REFUSE" || Boolean(payload.excessReason);
  const valid =
    Boolean(payload.commitmentId && payload.deliveryRef && payload.unit && payload.receivedAt) &&
    deliveredOk && refusedOk && excessOk;

  const mutation = useMutation({
    mutationFn: async () => {
      intent.current = stableIntent(intent.current, payload);
      return recordAsjReceipt(payload, intent.current.id);
    },
    onSuccess: (result) => onRecorded?.(result),
  });
  const result = mutation.data;
  const unit = payload.unit;

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm" aria-labelledby="asj-receipt-title">
      <DialogTitle id="asj-receipt-title">Record a delivery</DialogTitle>
      <DialogContent>
        {!online && (
          <Alert severity="warning" sx={{ mb: 2 }}>You are offline. Deliveries are recorded online only; nothing is queued.</Alert>
        )}
        {result ? (
          <Stack spacing={2} role="status" aria-live="polite">
            {result.replayed ? (
              <Alert severity="info">
                This delivery was already recorded on {formatWhen(result.receipt?.received_at)}. Nothing changed.
              </Alert>
            ) : (
              <Alert severity="success">Delivery recorded. Receiving goods does not mark anything as paid.</Alert>
            )}
            <Table size="small" aria-label="Delivery quantities">
              <TableBody>
                <TableRow><TableCell component="th" scope="row">Order reference</TableCell><TableCell>{result.receipt?.order_ref ?? commitment?.order_ref ?? "Not shown"}</TableCell></TableRow>
                <TableRow><TableCell component="th" scope="row">Delivery reference</TableCell><TableCell>{result.receipt?.delivery_ref ?? payload.deliveryRef}</TableCell></TableRow>
                <TableRow><TableCell component="th" scope="row">Ordered</TableCell><TableCell>{commitment ? formatAsjQuantity(commitment.quantity, commitment.unit) : "Not shown"}</TableCell></TableRow>
                <TableRow><TableCell component="th" scope="row">Received</TableCell><TableCell>{linesOf(result, "ACCEPTED").map((l) => formatAsjQuantity(l.quantity, l.unit ?? unit)).join(", ") || `0 ${unit}`}</TableCell></TableRow>
                <TableRow><TableCell component="th" scope="row">Refused</TableCell><TableCell>{linesOf(result, "REFUSED").map((l) => `${formatAsjQuantity(l.quantity, l.unit ?? unit)}${l.reason ? ` (${l.reason})` : ""}`).join(", ") || `0 ${unit}`}</TableCell></TableRow>
                <TableRow><TableCell component="th" scope="row">Accepted excess</TableCell><TableCell>{linesOf(result, "ACCEPTED_EXCESS").map((l) => `${formatAsjQuantity(l.quantity, l.unit ?? unit)}${l.reason ? ` (${l.reason})` : ""}`).join(", ") || `0 ${unit}`}</TableCell></TableRow>
              </TableBody>
            </Table>
          </Stack>
        ) : (
          <Stack spacing={2} component="form" noValidate aria-label="Delivery details" sx={{ mt: 1 }}>
            {commitment ? (
              <Alert severity="info" icon={false}>
                Order {commitment.order_ref}, line {commitment.line_ref}: {formatAsjQuantity(commitment.quantity, commitment.unit)} ordered.
              </Alert>
            ) : (
              <>
                <TextField label="Commitment id" required value={form.commitmentId} onChange={set("commitmentId")} />
                <TextField label="Unit" required value={form.unit} onChange={set("unit")} helperText="Must match the committed unit" />
              </>
            )}
            <TextField label="Delivery note reference" required value={form.deliveryRef} onChange={set("deliveryRef")} inputProps={{ maxLength: 100 }} />
            <TextField
              label={`Delivered quantity (${unit || "unit"})`}
              required
              value={form.deliveredQuantity}
              onChange={set("deliveredQuantity")}
              error={form.deliveredQuantity !== "" && !deliveredOk}
              helperText="Count everything that arrived, including anything you refuse"
              inputProps={{ inputMode: "decimal" }}
            />
            <TextField
              label={`Refused at inspection (${unit || "unit"})`}
              value={form.refusedQuantity}
              onChange={set("refusedQuantity")}
              error={!refusedOk}
              inputProps={{ inputMode: "decimal" }}
            />
            <TextField label="Refusal reason" value={form.refusalReason} onChange={set("refusalReason")} inputProps={{ maxLength: 500 }} />
            <TextField select label="Above the commitment" value={form.excessPolicy} onChange={set("excessPolicy")}>
              <MenuItem value="REFUSE">Refuse the excess</MenuItem>
              <MenuItem value="ACCEPT_EXCESS">Accept the excess (school policy, reason needed)</MenuItem>
            </TextField>
            {form.excessPolicy === "ACCEPT_EXCESS" && (
              <TextField label="Excess reason" required value={form.excessReason} onChange={set("excessReason")} inputProps={{ maxLength: 500 }} />
            )}
            <TextField label="Received at" type="datetime-local" required value={form.receivedAt} onChange={set("receivedAt")} InputLabelProps={{ shrink: true }} />
            {mutation.isError && (
              <Alert severity={isAsjDisabled(mutation.error) ? "info" : "error"} role="alert">
                {asjErrorMessage(mutation.error)}
              </Alert>
            )}
          </Stack>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>{result ? "Close" : "Cancel"}</Button>
        {!result && (
          <Button
            variant="contained"
            onClick={() => mutation.mutate()}
            disabled={!valid || !online || mutation.isPending || isAsjDisabled(mutation.error)}
          >
            {mutation.isError && !isAsjDisabled(mutation.error) ? "Retry" : mutation.isPending ? "Recording…" : "Record delivery"}
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
}
