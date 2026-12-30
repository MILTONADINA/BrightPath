// Step 2: claim verification for the CURRENT story version. The verifier
// records an opaque reference to the evidence (no file upload: files are
// disabled in release 1). A correction raises the version, so the claim must
// be verified again.

import { useMemo, useState, type FormEvent } from 'react';
import { Button, Stack, TextField, Typography } from '@mui/material';
import {
  recordClaimVerification,
  STORY_REF_MAX,
  STORY_REF_MIN,
  type StoryClaimInput,
  type StoryClaimVerification,
} from '@/lib/api/alumni-success-stories';
import { TARGET_SX, formatDate } from '../mentorship/mentorship-ui.helpers';
import type { StoryError } from './story-errors';
import { claimCurrent, type StoryEditorState } from './story-state';
import { IntentFeedback } from './story-ui';
import { useStoryIntent } from './useStoryIntent';

interface Props {
  editor: StoryEditorState;
  disabled: boolean;
  onVerified: (claim: StoryClaimVerification) => void;
  onError: (error: StoryError) => void;
}

type Outcome = { result: StoryClaimVerification | null; error: StoryError | null };

export default function StoryClaimStep({ editor, disabled, onVerified, onError }: Props) {
  const storyId = editor.draft?.id ?? '';
  const [ref, setRef] = useState('');
  const [touched, setTouched] = useState(false);
  const send = useMemo(
    () => (input: StoryClaimInput, id: string) => recordClaimVerification(storyId, input, id),
    [storyId],
  );
  const intent = useStoryIntent(send);
  const busy = intent.status === 'submitting';
  const checking = intent.status === 'checking';
  const current = claimCurrent(editor);
  const stale = !!editor.claim && !current;

  const handle = (out: Outcome) => {
    if (out.result) {
      setRef('');
      setTouched(false);
      onVerified(out.result);
    } else if (out.error && out.error.kind !== 'network') onError(out.error);
  };

  const r = ref.trim();
  const refError =
    touched && (r.length < STORY_REF_MIN || r.length > STORY_REF_MAX)
      ? `Use ${STORY_REF_MIN} to ${STORY_REF_MAX} characters.`
      : '';

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setTouched(true);
    if (!storyId || r.length < STORY_REF_MIN || r.length > STORY_REF_MAX) return;
    handle(await intent.submit({ evidence_ref: r }));
  };

  return (
    <Stack component="form" spacing={2} onSubmit={(e) => { void submit(e); }} noValidate aria-label="Claim verification">
      <Typography role="status" data-testid="story-claim-status">
        {current
          ? `Claim verification: confirmed by the server for version ${editor.version} on ${formatDate(editor.claim?.verified_at)}.`
          : stale
            ? `Claim verification: not current. The story was corrected to version ${editor.version}; verify the claims again.`
            : 'Claim verification: not recorded.'}
      </Typography>
      <Typography variant="body2">
        Check every claim in the story (for example the programme, year and achievements) against
        evidence you hold, then record where that evidence is kept.
      </Typography>
      {!current && (
        <>
          <TextField
            label="Evidence reference"
            value={ref}
            onChange={(e) => setRef(e.target.value)}
            error={!!refError}
            helperText={refError || 'A reference to the evidence, such as a file number. Do not paste personal data.'}
            slotProps={{ htmlInput: { maxLength: STORY_REF_MAX } }}
            required
            disabled={disabled || busy || checking}
          />
          <IntentFeedback
            status={intent.status}
            error={intent.error}
            onCheckStatus={() => { void intent.checkStatus().then(handle); }}
          />
          <Button
            type="submit"
            variant="contained"
            disabled={disabled || busy || checking || !storyId}
            sx={{ ...TARGET_SX, alignSelf: 'flex-start' }}
          >
            {busy ? 'Recording…' : 'Record claim verification'}
          </Button>
        </>
      )}
    </Stack>
  );
}
