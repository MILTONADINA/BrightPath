/**
 * FR-002 / FR-003 / FR-004 / US-90.2 (BP-BLUEPRINT-0580-001): grading scale
 * version editor. The registrar declares the input unit, the representable
 * input grid (decimal places), the input range, an optional explicit rounding
 * stage, and the band table. The live Gap/overlap checker must pass before
 * activation is offered; the backend refusal (422 GRADING.SCALE.GAP / OVERLAP,
 * naming the first failing input) remains authoritative. No scale is ever
 * prefilled or inferred: with none configured the editor starts empty.
 */
import { useMemo, useRef, useState } from 'react';
import { useUnsavedDraft } from '@/components/unsaved-input/useUnsavedDraft';
import { useGuardedLeave } from '@/hooks/useUnsavedInputGuard';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
import FormControlLabel from '@mui/material/FormControlLabel';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { useActivateGradingScale, useCurrentGradingScale } from '@/hooks/useTranscriptGpaConfig';
import { classifyConfigError, newIntentId, type GradingScaleSpec } from '@/lib/api/transcript-gpa-config';
import { ConfigErrorAlert, ConfigSkeleton, OnlineOnlyNotice } from './ConfigStates';
import { GapOverlapChecker } from './GapOverlapChecker';
import { ScaleBandTable } from './ScaleBandTable';
import { checkScale, endpointProbes, type ScaleDraft } from './scaleIntervals';

const EMPTY_SCALE_DRAFT: ScaleDraft = {
  input_unit: '',
  resolution_places: 0,
  domain_min: '',
  domain_max: '',
  rounding: null,
  bands: [],
};

const PLACES = [0, 1, 2, 3, 4];

function draftFromSpec(spec: GradingScaleSpec): ScaleDraft {
  return {
    input_unit: spec.input_unit,
    resolution_places: spec.resolution_places,
    domain_min: spec.domain_min,
    domain_max: spec.domain_max,
    rounding: spec.rounding ?? null,
    bands: spec.bands.map((band) => ({ ...band })),
  };
}

interface Props {
  /** FR-025: false shows the version in force only. */
  writesOffered?: boolean;
}

export function GradingScaleEditor({ writesOffered = true }: Props) {
  const online = useOnlineStatus();
  const current = useCurrentGradingScale(online);
  const activate = useActivateGradingScale();
  const [draft, setDraftState] = useState<ScaleDraft>(EMPTY_SCALE_DRAFT);
  const intentRef = useRef<string>(newIntentId());
  const markSaved = useUnsavedDraft(draft, activate.isPending);
  const leave = useGuardedLeave();

  // A changed scale is a different intent; an unchanged draft keeps its intent so
  // a retry after a lost response cannot activate a second version.
  const setDraft = (next: ScaleDraft) => {
    intentRef.current = newIntentId();
    activate.reset();
    setDraftState(next);
  };
  const patch = (fields: Partial<ScaleDraft>) => setDraft({ ...draft, ...fields });

  const check = useMemo(() => checkScale(draft), [draft]);
  const probes = useMemo(() => endpointProbes(draft), [draft]);
  const currentError = current.error ? classifyConfigError(current.error) : null;

  if (!online && !current.data) return <OnlineOnlyNotice />;
  if (current.isLoading) return <ConfigSkeleton label="Loading the grading scale in force" />;
  if (currentError && currentError.kind !== 'not_configured') {
    return <ConfigErrorAlert error={currentError} onRetry={() => void current.refetch()} />;
  }

  const inForce = current.data;
  const activateError = activate.error ? classifyConfigError(activate.error) : null;
  const canActivate = online && check.status === 'ok' && !activate.isPending;

  const submit = () => {
    if (!canActivate) return;
    activate.mutate(
      { intent_id: intentRef.current, ...draft, input_unit: draft.input_unit.trim() },
      { onSuccess: () => { markSaved(draft); intentRef.current = newIntentId(); } },
    );
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      {!online && <OnlineOnlyNotice />}
      {inForce ? (
        <Alert severity="info" action={writesOffered && <Button color="inherit" size="small" onClick={() => { void leave(async () => setDraft(draftFromSpec(inForce.spec))); }}>Start from this version</Button>}>
          Version {inForce.version_no} is in force: {inForce.spec.bands.length} bands over
          {' '}{inForce.spec.input_unit}, {inForce.spec.rounding
            ? `rounded half up to ${inForce.spec.rounding.places} places before banding`
            : 'no rounding before banding'}. Versions are immutable; saving creates the next version.
        </Alert>
      ) : (
        <Alert severity="info" role="status">No scale configured yet. Grades are not mapped and no GPA is calculated until a scale is activated.</Alert>
      )}

      {!writesOffered ? (
        <Alert severity="info" role="status">Changing the grading scale is not available in your school&apos;s release.</Alert>
      ) : (
        <>
          <Box component="fieldset" sx={{ border: 0, p: 0, m: 0, display: 'grid', gap: 2, gridTemplateColumns: { md: 'repeat(4, 1fr)' } }}>
            <Typography component="legend" variant="subtitle1" sx={{ mb: 1 }}>Input semantics</Typography>
            <TextField label="Input unit" required value={draft.input_unit} helperText="For example percent or marks; inputs in any other unit are refused"
              onChange={(e) => patch({ input_unit: e.target.value })} inputProps={{ maxLength: 40 }} />
            <TextField select label="Input decimal places" value={draft.resolution_places}
              helperText="0 = whole numbers only" onChange={(e) => patch({ resolution_places: Number(e.target.value) })}>
              {PLACES.map((p) => <MenuItem key={p} value={p}>{p}</MenuItem>)}
            </TextField>
            <TextField label="Lowest input" required value={draft.domain_min} inputProps={{ inputMode: 'decimal' }}
              onChange={(e) => patch({ domain_min: e.target.value })} />
            <TextField label="Highest input" required value={draft.domain_max} inputProps={{ inputMode: 'decimal' }}
              onChange={(e) => patch({ domain_max: e.target.value })} />
          </Box>

          <Box component="fieldset" sx={{ border: 0, p: 0, m: 0, display: 'flex', gap: 2, alignItems: 'center', flexWrap: 'wrap' }}>
            <Typography component="legend" variant="subtitle1" sx={{ mb: 1 }}>Rounding stage</Typography>
            <FormControlLabel
              control={<Checkbox checked={draft.rounding !== null}
                onChange={(e) => patch({ rounding: e.target.checked ? { stage: 'before_banding', places: 0, mode: 'half_up' } : null })} />}
              label="Round the input before banding (half up)" />
            {draft.rounding && (
              <TextField select size="small" label="Round to decimal places" value={draft.rounding.places} sx={{ minWidth: 200 }}
                onChange={(e) => patch({ rounding: { stage: 'before_banding', mode: 'half_up', places: Number(e.target.value) } })}>
                {PLACES.map((p) => <MenuItem key={p} value={p}>{p}</MenuItem>)}
              </TextField>
            )}
            {!draft.rounding && (
              <Typography variant="body2" color="text.secondary">
                No rounding: every input is banded exactly as entered, so whole-number bands leave fractional inputs unmapped.
              </Typography>
            )}
          </Box>

          <ScaleBandTable bands={draft.bands} unit={draft.input_unit} onChange={(bands) => patch({ bands })} />
          <GapOverlapChecker draft={draft} check={check} probes={probes} />

          {activateError && (
            <ConfigErrorAlert error={activateError} onReload={() => { activate.reset(); void current.refetch(); }} onRetry={submit} />
          )}
          {activate.isSuccess && (
            <Alert severity="success" role="status">Scale version {activate.data.version_no} activated.</Alert>
          )}
          <Box>
            <Button variant="contained" onClick={submit} disabled={!canActivate}>
              {activate.isPending ? 'Activating...' : 'Activate scale version'}
            </Button>
          </Box>
        </>
      )}
    </Box>
  );
}
