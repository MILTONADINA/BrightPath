/**
 * Evidence cited by a decision (FR-009, FR-015). Scores, attendance and fee balances are
 * cited here as evidence references only: the screen never reads a score, an attendance
 * percentage or a balance to suggest, pre-select or block a decision. Each item records its
 * state (approved, not published, contested, missing) so a decision that relies on
 * incomplete evidence stays pending on the server rather than being decided here.
 */
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import FormHelperText from '@mui/material/FormHelperText';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import {
  PROGRESSION_EVIDENCE_MAX,
  PROGRESSION_EVIDENCE_STATES,
  type ProgressionEvidenceComponent,
} from '@/lib/api/learner-membership/progression';
import { evidenceStateLabel, NO_AUTOMATIC_DECISION_NOTICE } from '../progression-copy';
import { COMPONENT_KEY_HELP, REF_HELP } from './progression-validation';
import { TARGET_SX } from './ProgressionStateViews.helpers';

const NATIVE_SELECT = { select: { native: true }, inputLabel: { shrink: true } } as const;

interface EvidenceFieldsProps {
  snapshotRef: string;
  onSnapshotRef: (value: string) => void;
  snapshotError?: string;
  components: ProgressionEvidenceComponent[];
  onComponents: (next: ProgressionEvidenceComponent[]) => void;
  rowErrors: Record<number, string>;
  disabled: boolean;
}

export function ProgressionEvidenceFields(props: EvidenceFieldsProps) {
  const { snapshotRef, onSnapshotRef, snapshotError, components, onComponents, rowErrors, disabled } = props;
  const update = (index: number, patch: Partial<ProgressionEvidenceComponent>) =>
    onComponents(components.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  const remove = (index: number) => onComponents(components.filter((_, i) => i !== index));
  const add = () => onComponents([...components, { key: '', state: 'approved', version_ref: '' }]);

  return (
    <Box component="fieldset" disabled={disabled} sx={{ border: 1, borderColor: 'divider', borderRadius: 1, p: 2, m: 0 }}>
      <Typography component="legend" sx={{ px: 0.5, fontWeight: 600 }}>Evidence (for information only)</Typography>
      <Typography variant="body2" sx={{ mb: 2 }}>{NO_AUTOMATIC_DECISION_NOTICE}</Typography>
      <TextField
        label="Evidence snapshot reference"
        value={snapshotRef}
        onChange={(event) => onSnapshotRef(event.target.value)}
        required
        fullWidth
        error={Boolean(snapshotError)}
        helperText={snapshotError ?? `The frozen evidence set this decision relies on. ${REF_HELP}`}
        slotProps={{ htmlInput: { maxLength: 200, autoComplete: 'off', dir: 'auto' } }}
      />
      <Box component="ul" aria-label="Cited evidence items" sx={{ listStyle: 'none', p: 0, m: 0, mt: 2, display: 'grid', gap: 2 }}>
        {components.map((row, index) => {
          const n = index + 1;
          return (
            <Box component="li" key={index} aria-label={`Evidence item ${n}`}>
              <Stack direction={{ xs: 'column', md: 'row' }} spacing={1}>
                <TextField
                  label={`Evidence item ${n} name`}
                  value={row.key}
                  onChange={(event) => update(index, { key: event.target.value })}
                  helperText={COMPONENT_KEY_HELP}
                  slotProps={{ htmlInput: { maxLength: 64, autoComplete: 'off' } }}
                />
                <TextField
                  select
                  label={`Evidence item ${n} state`}
                  value={row.state}
                  onChange={(event) => update(index, { state: event.target.value as ProgressionEvidenceComponent['state'] })}
                  slotProps={NATIVE_SELECT}
                  sx={{ minWidth: 180 }}
                >
                  {PROGRESSION_EVIDENCE_STATES.map((state) => (
                    <option key={state} value={state}>{evidenceStateLabel(state)}</option>
                  ))}
                </TextField>
                <TextField
                  label={`Evidence item ${n} version reference`}
                  value={row.version_ref}
                  onChange={(event) => update(index, { version_ref: event.target.value })}
                  helperText={REF_HELP}
                  slotProps={{ htmlInput: { maxLength: 200, autoComplete: 'off', dir: 'auto' } }}
                />
                <Box>
                  <Button onClick={() => remove(index)} sx={TARGET_SX} aria-label={`Remove evidence item ${n}`}>
                    Remove
                  </Button>
                </Box>
              </Stack>
              {rowErrors[index] ? <FormHelperText error role="alert">{rowErrors[index]}</FormHelperText> : null}
            </Box>
          );
        })}
      </Box>
      {rowErrors[PROGRESSION_EVIDENCE_MAX] ? (
        <FormHelperText error role="alert">{rowErrors[PROGRESSION_EVIDENCE_MAX]}</FormHelperText>
      ) : null}
      <Button
        variant="outlined"
        onClick={add}
        disabled={disabled || components.length >= PROGRESSION_EVIDENCE_MAX}
        sx={{ mt: 2, ...TARGET_SX }}
      >
        Cite another evidence item
      </Button>
    </Box>
  );
}
