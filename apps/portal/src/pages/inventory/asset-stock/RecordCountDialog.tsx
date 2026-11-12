import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogContentText from "@mui/material/DialogContentText";
import DialogTitle from "@mui/material/DialogTitle";
import InputAdornment from "@mui/material/InputAdornment";
import TextField from "@mui/material/TextField";
import { errorCode, newIntentId, recordStockCount } from "@/lib/api/assetStockModel";

const QUANTITY = /^\d{1,12}(\.\d{1,6})?$/;

const ERROR_TEXT: Record<string, string> = {
  "STOCK.UNIT.MISMATCH": "This item is counted in a different unit.",
  "STOCK.COUNT.STALE": "The ledger changed while you were counting. Count again.",
  "ASSET.CLASS.NOT_ENABLED": "This class is not enabled for your school.",
};

/**
 * Records a physical count (POST /assets/stores/counts). A count opens a
 * variance for investigation; it never edits the balance or the ledger.
 */
export function RecordCountDialog({
  itemId,
  unit,
  onClose,
}: {
  itemId: string;
  unit: string;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const [intentId] = useState(newIntentId);
  const [counted, setCounted] = useState("");
  const mutation = useMutation({
    mutationFn: () => recordStockCount({ intent_id: intentId, itemId, countedQuantity: counted, unit }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["stock-records", "counts", itemId] });
      void queryClient.invalidateQueries({ queryKey: ["stock-records", "variances", itemId] });
      onClose();
    },
  });
  const valid = QUANTITY.test(counted);
  const code = mutation.isError ? errorCode(mutation.error) : null;
  return (
    <Dialog open onClose={onClose} aria-labelledby="record-count-title" fullWidth maxWidth="xs">
      <DialogTitle id="record-count-title">Record count</DialogTitle>
      <DialogContent>
        <DialogContentText sx={{ mb: 2 }}>
          Enter what you physically counted. Any difference opens a variance; the balance does not
          change until an authorized correction is approved.
        </DialogContentText>
        <TextField
          fullWidth
          required
          label="Counted quantity"
          value={counted}
          onChange={(e) => setCounted(e.target.value.trim())}
          error={counted !== "" && !valid}
          helperText={counted !== "" && !valid ? "Enter a number, up to 6 decimal places" : " "}
          slotProps={{
            htmlInput: { inputMode: "decimal" },
            input: { endAdornment: <InputAdornment position="end">{unit}</InputAdornment> },
          }}
        />
        {mutation.isError ? (
          <Alert severity="error" role="alert">
            {(code && ERROR_TEXT[code]) || "The count was not recorded. Nothing was changed."}
          </Alert>
        ) : null}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="contained" disabled={!valid || mutation.isPending} onClick={() => mutation.mutate()}>
          {mutation.isPending ? "Saving..." : "Record count"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
