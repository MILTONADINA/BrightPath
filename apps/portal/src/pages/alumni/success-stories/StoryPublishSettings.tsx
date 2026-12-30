// Step 4: exact fields (only those the subject authority approved),
// audience and a mandatory expiry. Controlled by the editor page.

import {
  Checkbox,
  FormControl,
  FormControlLabel,
  FormGroup,
  FormHelperText,
  FormLabel,
  Radio,
  RadioGroup,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { STORY_AUDIENCES, type StoryAudience, type StoryField } from '@/lib/api/alumni-success-stories';
import { CONTROL_SX, TARGET_SX } from '../mentorship/mentorship-ui.helpers';
import {
  AUDIENCE_LABEL,
  FIELD_LABEL,
  approvedFields,
  type PublishSettings,
  type StoryEditorState,
} from './story-state';
import { MediaDisabledNote } from './story-ui';

interface Props {
  editor: StoryEditorState;
  settings: PublishSettings;
  disabled: boolean;
  onChange: (next: PublishSettings) => void;
}

function todayLocal(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export default function StoryPublishSettings({ editor, settings, disabled, onChange }: Props) {
  const approved = approvedFields(editor);
  const toggle = (f: StoryField) =>
    onChange({
      ...settings,
      fields: settings.fields.includes(f) ? settings.fields.filter((x) => x !== f) : [...settings.fields, f],
    });

  if (approved.length === 0) {
    return (
      <Typography role="status" data-testid="story-settings-blocked">
        No fields are approved yet. Record a subject authority first; only the fields it approves
        can be chosen here.
      </Typography>
    );
  }

  return (
    <Stack spacing={2} role="group" aria-label="Publication settings">
      <MediaDisabledNote />
      <FormControl component="fieldset" disabled={disabled} sx={CONTROL_SX}>
        <FormLabel component="legend">Fields to publish</FormLabel>
        <FormGroup>
          {approved.map((f) => (
            <FormControlLabel
              key={f}
              control={<Checkbox checked={settings.fields.includes(f)} onChange={() => toggle(f)} />}
              label={FIELD_LABEL[f]}
              sx={TARGET_SX}
            />
          ))}
        </FormGroup>
        <FormHelperText>Only fields the subject approved are listed.</FormHelperText>
      </FormControl>
      <FormControl disabled={disabled} sx={CONTROL_SX}>
        <FormLabel id="story-audience-label">Audience</FormLabel>
        <RadioGroup
          aria-labelledby="story-audience-label"
          value={settings.audience}
          onChange={(e) => onChange({ ...settings, audience: e.target.value as StoryAudience })}
        >
          {STORY_AUDIENCES.map((a) => (
            <FormControlLabel key={a} value={a} control={<Radio />} label={AUDIENCE_LABEL[a]} sx={TARGET_SX} />
          ))}
        </RadioGroup>
      </FormControl>
      <TextField
        type="date"
        label="Stop showing the story after"
        value={settings.expiryDate}
        onChange={(e) => onChange({ ...settings, expiryDate: e.target.value })}
        helperText="Required. The story stops being disclosed at the end of this day."
        slotProps={{ inputLabel: { shrink: true }, htmlInput: { min: todayLocal() } }}
        required
        disabled={disabled}
        sx={{ maxWidth: 320, '& .MuiInputBase-root': { minHeight: 48 } }}
      />
    </Stack>
  );
}
