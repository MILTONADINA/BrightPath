/**
 * Feature 91 (FR-015, US-91.8): a programme version owns its reference to ONE
 * exact unit version. Attaching never edits the unit, records no assessment
 * and never reclassifies learner evidence.
 */

import { useEffect, useState } from "react";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import FormControl from "@mui/material/FormControl";
import InputLabel from "@mui/material/InputLabel";
import MenuItem from "@mui/material/MenuItem";
import Select from "@mui/material/Select";
import Typography from "@mui/material/Typography";
import {
  classifyTvetUnitVersionError,
  newTvetIntentId,
  tvetCompetencyErrorCode,
  useCreateTvetProgrammeUnitReference,
  type TvetCompetencyUnitVersion,
} from "@/hooks/useTvet/competencyUnitVersions";
import { tvetUnitVersionErrorMessage } from "./unitVersionForm";
import { UnitVersionChip } from "./UnitVersionChip";

export interface ProgrammeOption {
  id: string;
  name: string;
}

export interface ProgrammeUnitReferenceDialogProps {
  open: boolean;
  organizationId: string;
  version: TvetCompetencyUnitVersion | null;
  programmes: ProgrammeOption[];
  onClose: () => void;
  onAttached?: () => void;
}

/** Code-based copy; the generic codes below come from the shared filter. */
export function programmeReferenceErrorMessage(error: unknown): string {
  const code = tvetCompetencyErrorCode(error);
  if (code === "CONFLICT") return "This programme already references a version of this unit.";
  if (code === "NOT_FOUND") return "The programme or unit version was not found in this school.";
  const kind = classifyTvetUnitVersionError(error);
  if (kind === "wrong_school") {
    return "The programme and the unit version belong to different schools. Choose a programme of this school.";
  }
  if (kind === "unknown") return "The programme reference could not be saved. Try again; a retry will not create a duplicate.";
  return tvetUnitVersionErrorMessage(kind);
}

export function ProgrammeUnitReferenceDialog({
  open,
  organizationId,
  version,
  programmes,
  onClose,
  onAttached,
}: ProgrammeUnitReferenceDialogProps) {
  const [programId, setProgramId] = useState("");
  const [intentId, setIntentId] = useState<string>(newTvetIntentId);
  const [message, setMessage] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const attach = useCreateTvetProgrammeUnitReference();

  useEffect(() => {
    if (!open) return;
    setProgramId("");
    setIntentId(newTvetIntentId());
    setMessage(null);
    setDone(false);
  }, [open, version?.id]);

  const choose = (value: string) => {
    setProgramId(value);
    setIntentId(newTvetIntentId());
    setMessage(null);
    setDone(false);
  };

  const submit = async () => {
    if (!version) return;
    if (!programId) {
      setMessage("Choose the programme that should reference this exact version.");
      return;
    }
    try {
      await attach.mutateAsync({
        programId,
        body: { organization_id: organizationId, unit_version_id: version.id, intent_id: intentId },
      });
      setDone(true);
      setMessage(null);
      onAttached?.();
    } catch (error) {
      if (classifyTvetUnitVersionError(error) === "intent_reused") setIntentId(newTvetIntentId());
      setMessage(programmeReferenceErrorMessage(error));
    }
  };

  return (
    <Dialog open={open} onClose={attach.isPending ? undefined : onClose} fullWidth maxWidth="sm" aria-labelledby="programme-reference-title">
      <DialogTitle id="programme-reference-title">Reference from a programme</DialogTitle>
      <DialogContent dividers>
        <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
          {version && (
            <Box sx={{ display: "flex", gap: 1, alignItems: "center", flexWrap: "wrap" }}>
              <Typography variant="body1" sx={{ fontFamily: "monospace" }}>
                {version.unit_key}
              </Typography>
              <UnitVersionChip version={version} />
            </Box>
          )}
          <Typography variant="body2" color="text.secondary">
            The programme will reference exactly this version. Later versions of the unit are not
            picked up automatically, and no learner assessment is recorded.
          </Typography>
          {message && (
            <Alert severity="error" role="alert">
              {message}
            </Alert>
          )}
          {done && (
            <Alert severity="success" role="status">
              The programme now references this exact version.
            </Alert>
          )}
          {programmes.length === 0 ? (
            <Typography color="text.secondary">
              No programmes exist in this school yet. The unit stays valid in the catalogue without one.
            </Typography>
          ) : (
            <FormControl fullWidth required disabled={attach.isPending || done}>
              <InputLabel id="programme-reference-programme-label">Programme</InputLabel>
              <Select
                labelId="programme-reference-programme-label"
                label="Programme"
                value={programId}
                onChange={(e) => choose(String(e.target.value))}
              >
                {programmes.map((p) => (
                  <MenuItem key={p.id} value={p.id}>
                    {p.name}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          )}
        </Box>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={attach.isPending}>
          {done ? "Close" : "Cancel"}
        </Button>
        {!done && (
          <Button
            variant="contained"
            onClick={() => void submit()}
            disabled={attach.isPending || !version || programmes.length === 0}
          >
            {attach.isPending ? "Saving..." : "Add reference"}
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
}
