// Step 3: subject authority. The subject's own consent, or another lawful
// basis with a recorded receipt, and the EXACT fields it approves. Mentorship
// consent is never an option here. A new record supersedes the earlier one on
// the server (the latest unrevoked authority is used).

import { useMemo, useState, type FormEvent } from 'react';
import {
  Button,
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
import {
  recordSubjectAuthority,
  STORY_FIELDS,
  STORY_REF_MAX,
  STORY_REF_MIN,
  type StoryBasis,
  type StoryField,
  type StorySubjectAuthority,
  type StorySubjectAuthorityInput,
} from '@/lib/api/alumni-success-stories';
import { CONTROL_SX, TARGET_SX } from '../mentorship/mentorship-ui.helpers';
import type { StoryError } from './story-errors';
import { BASIS_LABEL, FIELD_LABEL, authorityCurrent, type StoryEditorState } from './story-state';
import { IntentFeedback, MediaDisabledNote } from './story-ui';
import { useStoryIntent } from './useStoryIntent';

interface Props {
  editor: StoryEditorState;
  disabled: boolean;
  onRecorded: (authority: StorySubjectAuthority) => void;
  onError: (error: StoryError) => void;
}

type Outcome = { result: StorySubjectAuthority | null; error: StoryError | null };

export default function StoryAuthorityStep({ editor, disabled, onRecorded, onError }: Props) {
  const storyId = editor.draft?.id ?? '';
  const [basis, setBasis] = useState<StoryBasis | ''>('');
  const [receipt, setReceipt] = useState('');
  const [fields, setFields] = useState<StoryField[]>([]);
  const [touched, setTouched] = useState(false);
  const send = useMemo(
    () => (input: StorySubjectAuthorityInput, id: string) => recordSubjectAuthority(storyId, input, id),
    [storyId],
  );
  const intent = useStoryIntent(send);
  const busy = intent.status === 'submitting';
  const locked = disabled || busy || intent.status === 'checking';
  const current = authorityCurrent(editor);

  const r = receipt.trim();
  const receiptOk = r.length >= STORY_REF_MIN && r.length <= STORY_REF_MAX;
  const toggle = (f: StoryField) =>
    setFields((prev) => (prev.includes(f) ? prev.filter((x) => x !== f) : [...prev, f]));

  const handle = (out: Outcome) => {
    if (out.result) {
      setTouched(false);
      onRecorded(out.result);
    } else if (out.error && out.error.kind !== 'network') onError(out.error);
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setTouched(true);
    if (!storyId || !basis || !receiptOk || fields.length === 0) return;
    const ordered = STORY_FIELDS.filter((f) => fields.includes(f));
    handle(await intent.submit({ basis, receipt_ref: r, approved_fields: ordered }));
  };

  return (
    <Stack component="form" spacing={2} onSubmit={(e) => { void submit(e); }} noValidate aria-label="Subject authority">
      <Typography role="status" data-testid="story-authority-status">
        {current && editor.authority
          ? `Subject authority: confirmed by the server (${editor.authority.basis ? BASIS_LABEL[editor.authority.basis] : 'basis not reported'}). Approved fields: ${editor.authority.approved_fields.map((f) => FIELD_LABEL[f]).join(', ')}.`
          : 'Subject authority: not recorded.'}
      </Typography>
      <MediaDisabledNote />
      <FormControl error={touched && !basis} disabled={locked} sx={CONTROL_SX}>
        <FormLabel id="story-basis-label">Basis for publishing</FormLabel>
        <RadioGroup
          aria-labelledby="story-basis-label"
          value={basis}
          onChange={(e) => setBasis(e.target.value as StoryBasis)}
        >
          {(Object.keys(BASIS_LABEL) as StoryBasis[]).map((b) => (
            <FormControlLabel key={b} value={b} control={<Radio />} label={BASIS_LABEL[b]} sx={TARGET_SX} />
          ))}
        </RadioGroup>
        {touched && !basis && <FormHelperText>Choose a basis.</FormHelperText>}
      </FormControl>
      <TextField
        label="Consent or lawful-basis receipt reference"
        value={receipt}
        onChange={(e) => setReceipt(e.target.value)}
        error={touched && !receiptOk}
        helperText={
          touched && !receiptOk
            ? `Use ${STORY_REF_MIN} to ${STORY_REF_MAX} characters.`
            : 'Where the signed consent or legal basis is recorded.'
        }
        slotProps={{ htmlInput: { maxLength: STORY_REF_MAX } }}
        required
        disabled={locked}
      />
      <FormControl component="fieldset" error={touched && fields.length === 0} disabled={locked} sx={CONTROL_SX}>
        <FormLabel component="legend">Fields the subject approved for publication</FormLabel>
        <FormGroup>
          {STORY_FIELDS.map((f) => (
            <FormControlLabel
              key={f}
              control={<Checkbox checked={fields.includes(f)} onChange={() => toggle(f)} />}
              label={FIELD_LABEL[f]}
              sx={TARGET_SX}
            />
          ))}
        </FormGroup>
        <FormHelperText>
          {touched && fields.length === 0
            ? 'Choose at least one field.'
            : 'Only these fields can ever be published. Anything not ticked stays private.'}
        </FormHelperText>
      </FormControl>
      <IntentFeedback
        status={intent.status}
        error={intent.error}
        onCheckStatus={() => { void intent.checkStatus().then(handle); }}
      />
      <Button
        type="submit"
        variant="contained"
        disabled={locked || !storyId}
        sx={{ ...TARGET_SX, alignSelf: 'flex-start' }}
      >
        {busy ? 'Recording…' : current ? 'Record a new subject authority' : 'Record subject authority'}
      </Button>
    </Stack>
  );
}
