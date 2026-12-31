/**
 * FR-019.a: a person records that one fee structure replaces another, so a
 * price correction is not billed twice. The replaced fee is chosen from the
 * list: same year, same category, same school.
 */
import { useState } from "react";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { useUpdateFeeStructure, type FeeStructure } from "@/hooks/useFees";

type Replacing = Pick<FeeStructure, "academic_year_id" | "category" | "organization_id"> & {
  id?: string;
};

export const replaceableBy = (fee: Replacing, all: FeeStructure[]) =>
  all.filter(
    (other) =>
      other.id !== fee.id &&
      other.academic_year_id === fee.academic_year_id &&
      other.category === fee.category &&
      (!fee.organization_id || !other.organization_id || other.organization_id === fee.organization_id),
  );

export function ReplacesSelect({ fee, all, value, onChange }: {
  fee: Replacing;
  all: FeeStructure[];
  value: string;
  onChange: (id: string) => void;
}) {
  return (
    <TextField
      select
      id="fee-replaces"
      label="This fee replaces…"
      slotProps={{ select: { native: true }, inputLabel: { shrink: true } }}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      helperText="Choose the old fee when this is a new price for the same fee."
    >
      <option value="">Nothing: it is a new fee</option>
      {replaceableBy(fee, all).map((other) => (
        <option key={other.id} value={other.id}>{`${other.name} · ${other.amount}`}</option>
      ))}
    </TextField>
  );
}

function ReplacementDialog({ fee, all, onClose }: {
  fee: FeeStructure;
  all: FeeStructure[];
  onClose: () => void;
}) {
  const [replaced, setReplaced] = useState("");
  const [failure, setFailure] = useState("");
  const update = useUpdateFeeStructure();
  const save = async () => {
    setFailure("");
    try {
      await update.mutateAsync({ id: fee.id, data: { replaces_fee_structure_id: replaced } });
      onClose();
    } catch (error) {
      setFailure(error instanceof Error ? error.message : "Not saved. Please try again.");
    }
  };
  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="xs" aria-labelledby="replacement-title">
      <DialogTitle id="replacement-title">{fee.name}</DialogTitle>
      <DialogContent sx={{ display: "flex", flexDirection: "column", gap: 2, pt: 1 }}>
        <ReplacesSelect fee={fee} all={all} value={replaced} onChange={setReplaced} />
        <Typography variant="body2">This is recorded once and cannot be changed.</Typography>
        {failure && <Typography role="alert" color="error">{failure}</Typography>}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="contained" disabled={!replaced || update.isPending} onClick={() => { void save(); }}>
          Record replacement
        </Button>
      </DialogActions>
    </Dialog>
  );
}

export function RecordReplacement({ fee, all }: { fee: FeeStructure; all: FeeStructure[] }) {
  const [open, setOpen] = useState(false);
  if (!replaceableBy(fee, all).length) return null;
  return (
    <>
      <Button size="small" onClick={() => setOpen(true)} aria-label={`Replaces: ${fee.name}`}>
        Replaces…
      </Button>
      {open && <ReplacementDialog fee={fee} all={all} onClose={() => setOpen(false)} />}
    </>
  );
}
