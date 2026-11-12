/**
 * LabelSetEditor: configurable, purpose-bound labels (FR-005,
 * BP-LOCALE-DEMOGRAPHICS-001).
 *
 * A label set (for example family, religion, gender or disability) can only
 * be saved with a stated purpose; there is no way to save it, or make it
 * demanded, without one. "Not recorded" is always one of the values. This
 * editor never marks a label as required on any form, and label values are
 * presentation data only: nothing here feeds authorization or ranking.
 * The server (PUT /settings/locale/labels, settings.labels.manage) is
 * authoritative and rejects a missing purpose with 422.
 */
import { useMemo, useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import FormControl from '@mui/material/FormControl';
import InputLabel from '@mui/material/InputLabel';
import MenuItem from '@mui/material/MenuItem';
import Select from '@mui/material/Select';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { classifyApiFailure, failureMessage } from './api-errors';
import { COPY } from './copy';
import { useUpdateLabelSet } from './hooks';
import type { LabelSetDefinition } from './types';

/** Candidate sensitive label sets named by FR-005; none is active by default. */
const FALLBACK_LABEL_SETS = ['family', 'religion', 'gender', 'disability'];

export function parseLabelValues(text: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const line of text.split('\n')) {
    const v = line.trim();
    if (v.length === 0 || seen.has(v)) continue;
    seen.add(v);
    out.push(v);
  }
  if (!seen.has(COPY.notRecorded)) out.push(COPY.notRecorded);
  return out;
}

export function LabelSetEditor({ labelSets }: { labelSets?: LabelSetDefinition[] | null }) {
  const isOnline = useOnlineStatus();
  const update = useUpdateLabelSet();
  const names = useMemo(() => {
    const fromProfile = (labelSets ?? []).map((l) => l.label_set);
    return fromProfile.length > 0 ? fromProfile : FALLBACK_LABEL_SETS;
  }, [labelSets]);
  const [labelSet, setLabelSet] = useState<string>('');
  const [valuesText, setValuesText] = useState('');
  const [purpose, setPurpose] = useState('');
  const [attempted, setAttempted] = useState(false);

  const purposeMissing = purpose.trim().length === 0;
  const canSave = isOnline && labelSet.length > 0 && !purposeMissing && !update.isPending;
  const failure = update.error ? classifyApiFailure(update.error) : null;

  const choose = (name: string) => {
    setLabelSet(name);
    const existing = (labelSets ?? []).find((l) => l.label_set === name);
    setValuesText((existing?.values ?? []).filter((v) => v !== COPY.notRecorded).join('\n'));
    setPurpose(existing?.purpose_ref ?? '');
    setAttempted(false);
    update.reset();
  };

  const save = () => {
    setAttempted(true);
    if (purposeMissing || labelSet.length === 0) return;
    update.mutate({ label_set: labelSet, values: parseLabelValues(valuesText), purpose_ref: purpose.trim() });
  };

  return (
    <Box component="section" aria-labelledby="label-sets-heading" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Typography id="label-sets-heading" component="h2" variant="subtitle1" sx={{ fontWeight: 600 }}>
        {COPY.labelsTitle}
      </Typography>
      <Typography variant="body2" sx={{ color: 'text.secondary' }}>{COPY.labelsHelp}</Typography>
      <FormControl size="small" sx={{ maxWidth: 320 }}>
        <InputLabel id="label-set-name-label">{COPY.labelSetLabel}</InputLabel>
        <Select
          labelId="label-set-name-label"
          label={COPY.labelSetLabel}
          value={labelSet}
          onChange={(e) => choose(String(e.target.value))}
        >
          {names.map((n) => <MenuItem key={n} value={n}>{n}</MenuItem>)}
        </Select>
      </FormControl>
      {labelSet && (
        <>
          <TextField
            id="label-set-values"
            label={COPY.labelValuesLabel}
            value={valuesText}
            onChange={(e) => setValuesText(e.target.value)}
            multiline
            minRows={3}
            slotProps={{ htmlInput: { dir: 'auto', 'data-testid': 'label-set-values' } }}
            fullWidth
          />
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
            <Chip label={COPY.notRecorded} size="small" />
            <Typography variant="caption" sx={{ color: 'text.secondary' }}>{COPY.notRecordedHelp}</Typography>
          </Box>
          <TextField
            id="label-set-purpose"
            label={COPY.purposeLabel}
            value={purpose}
            onChange={(e) => setPurpose(e.target.value)}
            required
            error={attempted && purposeMissing}
            helperText={COPY.purposeRequired}
            slotProps={{
              htmlInput: { 'data-testid': 'label-set-purpose' },
              formHelperText: { role: attempted && purposeMissing ? 'alert' : undefined },
            }}
            fullWidth
          />
          <Button variant="contained" onClick={save} disabled={!canSave} sx={{ alignSelf: 'flex-start', minHeight: 48 }}>
            {COPY.saveLabels}
          </Button>
          {!isOnline && <Alert severity="warning">{COPY.offline}</Alert>}
          {failure && <Alert severity={failure === 'conflict' ? 'warning' : 'error'} role="alert">{failureMessage(failure)}</Alert>}
          {update.isSuccess && <Alert severity="success" role="status">{COPY.saved}</Alert>}
        </>
      )}
    </Box>
  );
}
