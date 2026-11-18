import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogContentText from "@mui/material/DialogContentText";
import DialogTitle from "@mui/material/DialogTitle";
import TextField from "@mui/material/TextField";
import {
  createCustodyHandover,
  errorCode,
  newIntentId,
  requestOwnershipTransfer,
} from "@/lib/api/assetStockModel";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const ERROR_TEXT: Record<string, string> = {
  "ASSET.CUSTODY.STALE": "This asset changed hands while you were working. Reload to see the latest.",
  "ASSET.IDENTITY.CONFLICT": "The destination school already has an asset with this code, barcode or serial.",
  "ASSET.OWNERSHIP.STALE": "Ownership changed while you were working. Reload and try again.",
  "ASSET.CLASS.NOT_ENABLED": "This class is not enabled for your school.",
  IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST: "This request was already sent with different details. Start again.",
};

function failureText(error: unknown): string {
  const code = errorCode(error);
  return (code && ERROR_TEXT[code]) || "The request was not accepted. Nothing was changed.";
}

interface DialogProps {
  assetId: string;
  onClose: () => void;
}

/** Custody handover to another school leaf; legal ownership is not touched. */
export function TransferCustodyDialog({
  assetId,
  sourceOrganizationId,
  baseCustodyVersion,
  onClose,
}: DialogProps & { sourceOrganizationId: string; baseCustodyVersion: number }) {
  const queryClient = useQueryClient();
  const [intentId] = useState(newIntentId);
  const [destination, setDestination] = useState("");
  const mutation = useMutation({
    mutationFn: () =>
      createCustodyHandover({
        intent_id: intentId,
        assetId,
        baseCustodyVersion,
        sourceOrganizationId,
        destinationOrganizationId: destination,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["asset-custody-history", assetId] });
      void queryClient.invalidateQueries({ queryKey: ["asset-detail", assetId] });
      onClose();
    },
  });
  const valid = UUID.test(destination) && destination !== sourceOrganizationId;
  return (
    <Dialog open onClose={onClose} aria-labelledby="transfer-custody-title" fullWidth maxWidth="sm">
      <DialogTitle id="transfer-custody-title">Transfer custody</DialogTitle>
      <DialogContent>
        <DialogContentText sx={{ mb: 2 }}>
          The asset is released by this school and received by the destination school. Who legally
          owns it does not change; that needs a separate, approved ownership transfer.
        </DialogContentText>
        <TextField
          fullWidth
          required
          label="Destination school id"
          value={destination}
          onChange={(e) => setDestination(e.target.value.trim())}
          error={destination !== "" && !valid}
          helperText={destination !== "" && !valid ? "Enter a different school's id" : " "}
        />
        {mutation.isError ? (
          <Alert severity="error" role="alert">
            {failureText(mutation.error)}
          </Alert>
        ) : null}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="contained" disabled={!valid || mutation.isPending} onClick={() => mutation.mutate()}>
          {mutation.isPending ? "Sending..." : "Transfer custody"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

/** Requests a legal ownership change; an independent approver must accept it. */
export function OwnershipTransferDialog({ assetId, onClose }: DialogProps) {
  const [intentId] = useState(newIntentId);
  const [toOrganizationId, setTo] = useState("");
  const [reason, setReason] = useState("");
  const mutation = useMutation({
    mutationFn: () =>
      requestOwnershipTransfer({
        intent_id: intentId,
        assetId,
        toOrganizationId,
        ...(reason.trim() ? { reason: reason.trim() } : {}),
      }),
  });
  const valid = UUID.test(toOrganizationId);
  return (
    <Dialog open onClose={onClose} aria-labelledby="ownership-transfer-title" fullWidth maxWidth="sm">
      <DialogTitle id="ownership-transfer-title">Request ownership transfer</DialogTitle>
      <DialogContent>
        <DialogContentText sx={{ mb: 2 }}>
          This asks for the legal owner to change. Nothing changes until a different, authorized
          person approves the request.
        </DialogContentText>
        <TextField
          fullWidth
          required
          label="New owner school id"
          value={toOrganizationId}
          onChange={(e) => setTo(e.target.value.trim())}
          error={toOrganizationId !== "" && !valid}
          helperText={toOrganizationId !== "" && !valid ? "Enter a school id" : " "}
        />
        <TextField
          fullWidth
          label="Reason"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          multiline
          minRows={2}
          slotProps={{ htmlInput: { maxLength: 500 } }}
        />
        {mutation.isSuccess ? (
          <Alert severity="success" role="status" sx={{ mt: 2 }}>
            Request sent. Ownership changes only after approval.
          </Alert>
        ) : null}
        {mutation.isError ? (
          <Alert severity="error" role="alert" sx={{ mt: 2 }}>
            {failureText(mutation.error)}
          </Alert>
        ) : null}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>{mutation.isSuccess ? "Close" : "Cancel"}</Button>
        <Button
          variant="contained"
          disabled={!valid || mutation.isPending || mutation.isSuccess}
          onClick={() => mutation.mutate()}
        >
          {mutation.isPending ? "Sending..." : "Request transfer"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
