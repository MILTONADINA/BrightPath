/**
 * Feature 91 (FR-014, FR-016, US-91.8): author a NEW immutable competency-unit
 * version, either the first version of a unit (no programme needed) or the
 * supersession of the exact latest version. Versions are never edited.
 *
 * One `intent_id` identifies one payload: it is kept for a retry of the same
 * content and regenerated as soon as the editor changes anything.
 */

import { useEffect, useMemo, useState } from "react";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import FormControl from "@mui/material/FormControl";
import InputLabel from "@mui/material/InputLabel";
import MenuItem from "@mui/material/MenuItem";
import Select from "@mui/material/Select";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import {
  classifyTvetUnitVersionError,
  newTvetIntentId,
  useCreateTvetUnitVersion,
  type TvetCompetencyUnitVersion,
} from "@/hooks/useTvet/competencyUnitVersions";
import { UnitComponentFields } from "./UnitComponentFields";
import {
  buildTvetUnitVersionBody,
  emptyTvetUnitVersionForm,
  tvetFormComponents,
  tvetUnitVersionErrorMessage,
  tvetUnitVersionFormFromBase,
  type TvetRuleOption,
  type TvetUnitVersionFormState,
} from "./unitVersionForm";

const OTHER_RULE = "__other_rule_version__";

export interface NewUnitVersionDialogProps {
  open: boolean;
  organizationId: string;
  /** The exact latest version being superseded, or null for a new unit. */
  base: TvetCompetencyUnitVersion | null;
  ruleOptions: TvetRuleOption[];
  onClose: () => void;
  /** Conflict recovery: refetch the catalogue and close. */
  onReload: () => void;
  onCreated?: (version: TvetCompetencyUnitVersion) => void;
}

export function NewUnitVersionDialog({
  open,
  organizationId,
  base,
  ruleOptions,
  onClose,
  onReload,
  onCreated,
}: NewUnitVersionDialogProps) {
  const [form, setForm] = useState<TvetUnitVersionFormState>(emptyTvetUnitVersionForm);
  const [intentId, setIntentId] = useState<string>(newTvetIntentId);
  const [message, setMessage] = useState<string | null>(null);
  const [conflict, setConflict] = useState(false);
  const [ruleChoice, setRuleChoice] = useState<string>("");
  const createVersion = useCreateTvetUnitVersion();

  useEffect(() => {
    if (!open) return;
    const initial = base ? tvetUnitVersionFormFromBase(base) : emptyTvetUnitVersionForm();
    setForm(initial);
    setRuleChoice(
      initial.ruleVersionId === ""
        ? ""
        : ruleOptions.some((r) => r.ruleVersionId === initial.ruleVersionId)
          ? initial.ruleVersionId
          : OTHER_RULE,
    );
    setIntentId(newTvetIntentId());
    setMessage(null);
    setConflict(false);
    // ruleOptions is derived per render by the caller; re-seed only on open/base.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, base]);

  const rule = useMemo(
    () => ruleOptions.find((r) => r.ruleVersionId === form.ruleVersionId.trim()),
    [ruleOptions, form.ruleVersionId],
  );
  const components = tvetFormComponents(form, rule);
  const busy = createVersion.isPending;
  const locked = busy || conflict;

  /** Any content change is a new payload, so it gets a new intent. */
  const update = (patch: Partial<TvetUnitVersionFormState>) => {
    setForm((prev) => ({ ...prev, ...patch }));
    setIntentId(newTvetIntentId());
    setMessage(null);
  };

  const onRuleChoice = (value: string) => {
    setRuleChoice(value);
    update({ ruleVersionId: value === OTHER_RULE ? "" : value });
  };

  const submit = async () => {
    const built = buildTvetUnitVersionBody(form, { organizationId, intentId, base, rule });
    if (!built.ok) {
      setMessage(built.message);
      return;
    }
    try {
      const created = await createVersion.mutateAsync({ unitKey: built.unitKey, body: built.body });
      onCreated?.(created);
      onClose();
    } catch (error) {
      const kind = classifyTvetUnitVersionError(error);
      if (kind === "reload") setConflict(true);
      if (kind === "intent_reused") setIntentId(newTvetIntentId());
      setMessage(tvetUnitVersionErrorMessage(kind));
    }
  };

  const title = base ? `New version of ${base.unit_key}` : "New competency unit";

  return (
    <Dialog open={open} onClose={busy ? undefined : onClose} fullWidth maxWidth="md" aria-labelledby="new-unit-version-title">
      <DialogTitle id="new-unit-version-title">{title}</DialogTitle>
      <DialogContent dividers>
        <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
          {base && (
            <Typography variant="body2" color="text.secondary">
              Superseding version {base.version_no}. The earlier version and any learner evidence
              recorded under it stay unchanged.
            </Typography>
          )}
          {message && (
            <Alert
              severity={conflict ? "warning" : "error"}
              role="alert"
              action={conflict ? <Button color="inherit" size="small" onClick={onReload}>Reload</Button> : undefined}
            >
              {message}
            </Alert>
          )}
          {!base && (
            <TextField
              label="Unit key"
              required
              value={form.unitKey}
              onChange={(e) => update({ unitKey: e.target.value })}
              helperText="A stable key for this unit. A programme is not needed to create it."
              disabled={locked}
              fullWidth
            />
          )}
          <FormControl fullWidth required disabled={locked}>
            <InputLabel id="unit-rule-version-label">Curriculum or accreditor rule version</InputLabel>
            <Select
              labelId="unit-rule-version-label"
              label="Curriculum or accreditor rule version"
              value={ruleChoice}
              onChange={(e) => onRuleChoice(String(e.target.value))}
            >
              {ruleOptions.map((r) => (
                <MenuItem key={r.ruleVersionId} value={r.ruleVersionId}>
                  {r.ruleVersionId} ({r.components.join(", ")})
                </MenuItem>
              ))}
              <MenuItem value={OTHER_RULE}>Another rule version (enter its id)</MenuItem>
            </Select>
          </FormControl>
          {ruleChoice === OTHER_RULE && (
            <TextField
              label="Rule version id"
              required
              value={form.ruleVersionId}
              onChange={(e) => update({ ruleVersionId: e.target.value })}
              disabled={locked}
              fullWidth
            />
          )}
          {rule ? (
            <Box>
              <Typography variant="subtitle2" gutterBottom>
                Components composed by this rule
              </Typography>
              <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
                {rule.components.map((c) => (
                  <Chip key={c} label={c} variant="outlined" />
                ))}
              </Box>
            </Box>
          ) : (
            ruleChoice === OTHER_RULE && (
              <TextField
                label="Components the rule composes (comma-separated, exactly as in the rule)"
                required
                value={form.componentsText}
                onChange={(e) => update({ componentsText: e.target.value })}
                disabled={locked}
                fullWidth
              />
            )
          )}
          <TextField
            label="Learning outcomes (one per line)"
            value={form.learningOutcomesText}
            onChange={(e) => update({ learningOutcomesText: e.target.value })}
            disabled={locked}
            multiline
            minRows={3}
            fullWidth
          />
          <UnitComponentFields
            components={components}
            evidenceText={form.evidenceText}
            durations={form.durations}
            knownEvidenceForms={rule?.knownEvidenceForms ?? {}}
            disabled={locked}
            onEvidenceChange={(key, text) => update({ evidenceText: { ...form.evidenceText, [key]: text } })}
            onDurationChange={(key, draft) => update({ durations: { ...form.durations, [key]: draft } })}
          />
          <Typography variant="subtitle2">Provenance (required)</Typography>
          <Box sx={{ display: "flex", gap: 2, flexWrap: "wrap" }}>
            <TextField
              label="Provenance source"
              required
              value={form.provenanceSource}
              onChange={(e) => update({ provenanceSource: e.target.value })}
              helperText="Where this definition comes from"
              disabled={locked}
              sx={{ flex: "1 1 14rem" }}
            />
            <TextField
              label="Provenance reference"
              required
              value={form.provenanceReference}
              onChange={(e) => update({ provenanceReference: e.target.value })}
              helperText="The exact document, clause or edition"
              disabled={locked}
              sx={{ flex: "1 1 14rem" }}
            />
          </Box>
        </Box>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={busy}>
          Cancel
        </Button>
        {conflict ? (
          <Button variant="contained" onClick={onReload}>
            Reload
          </Button>
        ) : (
          <Button variant="contained" onClick={() => void submit()} disabled={busy}>
            {busy ? "Saving..." : "Create version"}
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
}
