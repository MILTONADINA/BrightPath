/** Which item a draft versions: an existing one, or a new one that gets its code here. */
import { Stack, TextField, Typography } from '@mui/material';
import { ChoicePicker } from './ChoicePicker';
import { resolveDraftKey, type DraftKey } from './draft-key';
import type { StaffChoices } from './useStaffChoices';

interface Props {
  noun: 'course' | 'programme';
  value: DraftKey;
  choices: StaffChoices;
  onChange: (value: DraftKey) => void;
}

export function DraftKeyField({ noun, value, choices, onChange }: Props) {
  const { base, taken, valid } = resolveDraftKey(value, choices);
  return (
    <Stack spacing={1}>
      <Stack direction={{ xs: 'column', md: 'row' }} spacing={2}>
        <ChoicePicker id={`${noun}-existing`} label={`Existing ${noun}`} choices={choices} value={value.existing}
          empty={`No ${noun} yet. Give a new code.`} helperText={`Leave empty for a new ${noun}.`}
          onChange={(c) => onChange({ existing: c?.id ?? '', fresh: '' })} />
        <TextField id={`${noun}-key`} label={`New ${noun} code`} value={value.fresh} disabled={Boolean(value.existing)}
          onChange={(e) => onChange({ existing: '', fresh: e.target.value })} size="small" fullWidth
          error={Boolean(value.fresh) && !valid}
          helperText={taken ? `This code is in use. Pick it under Existing ${noun}.` : 'Letters, digits, dot, dash or underscore.'} />
      </Stack>
      <Typography variant="caption" color="text.secondary" data-testid={`${noun}-base`}>
        {base > 0 ? `Replaces version ${base}, the latest one.` : `Creates version 1 of a new ${noun}.`}
      </Typography>
    </Stack>
  );
}
