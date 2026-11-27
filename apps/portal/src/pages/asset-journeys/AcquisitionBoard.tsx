/**
 * US-58.1 acquisition board: request, approval, commitment, receipt,
 * identity, available custody and assignment stay separate columns with their
 * own counts. No procurement stage implies payment, so no card ever shows a
 * paid badge; a requisition's "completed" status is not complete acquisition.
 *
 * Counts come only from reads that exist: requisitions from the bounded
 * `GET /finance/procurement/requisitions`; commitments and receipts recorded
 * in this session from their mutation answers. Stages with no read operation
 * show "Not available" rather than a guessed zero (open question Q-G2-2).
 */
import { useRef, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Chip from "@mui/material/Chip";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import Skeleton from "@mui/material/Skeleton";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { useAuth } from "@/contexts/AuthContext";
import { fetchRequisitions, type PurchaseRequisition } from "@/lib/api/procurement";
import {
  ASJ_ACQUISITION_STAGES, ASJ_CURRENCY_PATTERN, ASJ_MONEY_PATTERN, ASJ_QUANTITY_PATTERN,
  asjErrorMessage, formatAsjMoney, formatAsjQuantity, isAsjDisabled, recordAsjCommitment, stableIntent,
  type AsjAcquisitionStage, type AsjCommitment, type AsjReceiptResult,
} from "@/lib/api/asset-journeys";
import ReceiptDialog from "./ReceiptDialog";

export const STAGE_LABEL: Record<AsjAcquisitionStage, string> = {
  REQUEST: "Request", APPROVAL: "Approval", COMMITMENT: "Commitment", RECEIPT: "Receipt",
  IDENTITY: "Identity", AVAILABLE_CUSTODY: "Available custody", ASSIGNMENT: "Assignment",
};

/** Requisition status text. Deliberately has no payment wording. */
const REQUISITION_STATUS: Record<PurchaseRequisition["status"], string> = {
  pending: "Awaiting approval", processing: "In review", approved: "Approved",
  rejected: "Rejected", completed: "Request closed",
};

interface Props { organizationId: string; online: boolean }
type Item = { key: string; title: string; detail: string; chip?: string; action?: () => void; actionLabel?: string };

export default function AcquisitionBoard({ organizationId, online }: Props) {
  const { profile } = useAuth();
  const [commitments, setCommitments] = useState<AsjCommitment[]>([]);
  const [receipts, setReceipts] = useState<AsjReceiptResult[]>([]);
  const [commitFor, setCommitFor] = useState<PurchaseRequisition | null>(null);
  const [receiveFor, setReceiveFor] = useState<AsjCommitment | null>(null);
  const [receiveOpen, setReceiveOpen] = useState(false);

  const query = useQuery({
    queryKey: ["asset-journeys", "requisitions", profile?.tenant_id, organizationId],
    queryFn: () => fetchRequisitions(profile?.tenant_id ?? "", 100),
    enabled: Boolean(profile?.tenant_id),
  });

  if (query.isLoading) {
    return (
      <Box aria-busy="true" aria-label="Loading acquisition board" sx={{ display: "flex", gap: 2 }}>
        {ASJ_ACQUISITION_STAGES.slice(0, 4).map((s) => <Skeleton key={s} variant="rounded" width={220} height={180} />)}
      </Box>
    );
  }
  if (query.isError) {
    if (isAsjDisabled(query.error)) {
      return <Alert severity="info">Acquisitions are not enabled for your school.</Alert>;
    }
    return (
      <Alert severity="error" action={<Button color="inherit" onClick={() => { void query.refetch(); }}>Retry</Button>}>
        The acquisition board could not load. {asjErrorMessage(query.error)}
      </Alert>
    );
  }

  const page = query.data;
  const reqs = (page?.data ?? []).filter((r) => !organizationId || !r.organization_id || r.organization_id === organizationId);
  const more = page?.meta?.hasMore ? "+" : "";
  const columns: Record<AsjAcquisitionStage, { count: string; items: Item[] } | null> = {
    REQUEST: {
      count: `${reqs.filter((r) => r.status === "pending" || r.status === "processing").length}${more}`,
      items: reqs.filter((r) => r.status === "pending" || r.status === "processing").map((r) => ({
        key: r.id, title: r.title, chip: REQUISITION_STATUS[r.status],
        detail: r.estimated_cost && r.currency ? `Estimate ${formatAsjMoney(r.estimated_cost, r.currency)}` : "No estimate",
      })),
    },
    APPROVAL: {
      count: `${reqs.filter((r) => r.status === "approved").length}${more}`,
      items: reqs.filter((r) => r.status === "approved").map((r) => ({
        key: r.id, title: r.title, chip: REQUISITION_STATUS[r.status],
        detail: r.estimated_cost && r.currency ? `Estimate ${formatAsjMoney(r.estimated_cost, r.currency)}` : "No estimate",
        action: () => setCommitFor(r), actionLabel: "Record commitment",
      })),
    },
    COMMITMENT: {
      count: String(commitments.length),
      items: commitments.map((c) => ({
        key: c.id, title: `Order ${c.order_ref}, line ${c.line_ref}`, chip: "Committed",
        detail: `${formatAsjQuantity(c.quantity, c.unit)} for ${formatAsjMoney(c.amount, c.currency)}`,
        action: () => { setReceiveFor(c); setReceiveOpen(true); }, actionLabel: "Record delivery",
      })),
    },
    RECEIPT: {
      count: String(receipts.length),
      items: receipts.map((r, i) => ({
        key: r.receipt?.id ?? `receipt-${i}`, title: `Delivery ${r.receipt?.delivery_ref ?? ""}`,
        chip: r.replayed ? "Already recorded" : "Received", detail: `Order ${r.receipt?.order_ref ?? ""}`,
      })),
    },
    IDENTITY: null,
    AVAILABLE_CUSTODY: null,
    ASSIGNMENT: null,
  };
  const empty = reqs.length === 0 && commitments.length === 0 && receipts.length === 0;

  return (
    <Stack spacing={2}>
      <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 1 }}>
        <Typography variant="body2" color="text.secondary">
          Each stage is recorded separately. A commitment or receipt never means the supplier was paid.
        </Typography>
        <Button variant="outlined" disabled={!online} onClick={() => { setReceiveFor(null); setReceiveOpen(true); }}>
          Record a delivery
        </Button>
      </Box>
      {empty && <Alert severity="info">No acquisitions yet. Approved requisitions appear here ready for a commitment.</Alert>}
      <Box role="list" aria-label="Acquisition stages" sx={{ display: "flex", gap: 2, overflowX: "auto", pb: 1 }}>
        {ASJ_ACQUISITION_STAGES.map((stage) => {
          const col = columns[stage];
          const headingId = `asj-stage-${stage}`;
          return (
            <Box key={stage} role="listitem" aria-labelledby={headingId} sx={{ minWidth: 220, flex: "0 0 220px" }}>
              <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 1 }}>
                <Typography id={headingId} variant="subtitle2" component="h3">{STAGE_LABEL[stage]}</Typography>
                <Chip
                  size="small"
                  label={col ? col.count : "Not available"}
                  aria-label={col ? `${STAGE_LABEL[stage]}: ${col.count} items` : `${STAGE_LABEL[stage]}: count not available`}
                />
              </Box>
              {!col && (
                <Typography variant="caption" color="text.secondary">No read for this stage is enabled yet.</Typography>
              )}
              {col?.items.slice(0, 25).map((item) => (
                <Card key={item.key} variant="outlined" sx={{ mb: 1 }}>
                  <CardContent sx={{ p: 1.5, "&:last-child": { pb: 1.5 } }}>
                    <Typography variant="body2" sx={{ fontWeight: 600, overflowWrap: "anywhere" }}>{item.title}</Typography>
                    {item.chip && <Chip size="small" label={item.chip} sx={{ mt: 0.5 }} />}
                    <Typography variant="caption" sx={{ display: "block", mt: 0.5 }}>{item.detail}</Typography>
                    {item.action && (
                      <Button size="small" onClick={item.action} disabled={!online} sx={{ mt: 1, minHeight: 36 }}>
                        {item.actionLabel}
                      </Button>
                    )}
                  </CardContent>
                </Card>
              ))}
            </Box>
          );
        })}
      </Box>
      {commitFor && (
        <CommitmentDialog
          requisition={commitFor}
          organizationId={organizationId}
          online={online}
          onClose={() => setCommitFor(null)}
          onRecorded={(c) => setCommitments((prev) => (prev.some((p) => p.id === c.id) ? prev : [c, ...prev]))}
        />
      )}
      {receiveOpen && (
        <ReceiptDialog
          key={receiveFor?.id ?? "manual"}
          open
          onClose={() => setReceiveOpen(false)}
          organizationId={organizationId}
          online={online}
          commitment={receiveFor}
          onRecorded={(r) =>
            setReceipts((prev) => (r.receipt && prev.some((p) => p.receipt?.id === r.receipt?.id) ? prev : [r, ...prev]))
          }
        />
      )}
    </Stack>
  );
}

function CommitmentDialog({ requisition, organizationId, online, onClose, onRecorded }: {
  requisition: PurchaseRequisition; organizationId: string; online: boolean;
  onClose: () => void; onRecorded: (c: AsjCommitment) => void;
}) {
  const intent = useRef<{ digest: string; id: string } | null>(null);
  const [f, setF] = useState({ lineRef: "", orderRef: "", quantity: "", unit: "", amount: "", currency: requisition.currency ?? "" });
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF((p) => ({ ...p, [k]: e.target.value }));
  const input = { organizationId, ...f, currency: f.currency.trim().toUpperCase() };
  const valid = Boolean(f.lineRef.trim() && f.orderRef.trim() && f.unit.trim()) && ASJ_QUANTITY_PATTERN.test(f.quantity)
    && ASJ_MONEY_PATTERN.test(f.amount) && ASJ_CURRENCY_PATTERN.test(input.currency);
  const m = useMutation({
    mutationFn: () => {
      intent.current = stableIntent(intent.current, { requisitionId: requisition.id, ...input });
      return recordAsjCommitment(requisition.id, input, intent.current.id);
    },
    onSuccess: (c) => { onRecorded(c); onClose(); },
  });
  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="sm" aria-labelledby="asj-commit-title">
      <DialogTitle id="asj-commit-title">Record commitment: {requisition.title}</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ mt: 1 }}>
          <Alert severity="info" icon={false}>A commitment records what was ordered. It does not pay the supplier.</Alert>
          <TextField label="Requisition line reference" required value={f.lineRef} onChange={set("lineRef")} inputProps={{ maxLength: 100 }} />
          <TextField label="Purchase order reference" required value={f.orderRef} onChange={set("orderRef")} inputProps={{ maxLength: 100 }} />
          <TextField label="Quantity" required value={f.quantity} onChange={set("quantity")} inputProps={{ inputMode: "decimal" }} />
          <TextField label="Unit" required value={f.unit} onChange={set("unit")} inputProps={{ maxLength: 20 }} />
          <TextField label="Amount" required value={f.amount} onChange={set("amount")} inputProps={{ inputMode: "decimal" }} />
          <TextField label="Currency (ISO code)" required value={f.currency} onChange={set("currency")} inputProps={{ maxLength: 3 }} />
          {m.isError && <Alert severity={isAsjDisabled(m.error) ? "info" : "error"} role="alert">{asjErrorMessage(m.error)}</Alert>}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="contained" onClick={() => m.mutate()} disabled={!valid || !online || m.isPending || isAsjDisabled(m.error)}>
          {m.isError && !isAsjDisabled(m.error) ? "Retry" : "Record commitment"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
