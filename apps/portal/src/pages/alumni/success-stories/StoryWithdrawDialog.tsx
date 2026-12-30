// Withdraw or correct a story (FR-008). Both stop any new disclosure at once
// and keep the provenance records. A correction returns the story to draft at
// a new version, so the claims must be verified again before republishing.
// The server offers no text edit endpoint, so a correction changes no wording
// here (open question recorded in the stage notes).

import { useMemo, useState } from 'react';
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  FormControlLabel,
  FormLabel,
  Radio,
  RadioGroup,
  Stack,
  Typography,
} from '@mui/material';
import {
  withdrawStory,
  type StoryWithdrawal,
  type StoryWithdrawInput,
  type StoryWithdrawKind,
} from '@/lib/api/alumni-success-stories';
import { CONTROL_SX, TARGET_SX } from '../mentorship/mentorship-ui.helpers';
import type { StoryError } from './story-errors';
import { IntentFeedback } from './story-ui';
import { useStoryIntent } from './useStoryIntent';

const KIND_LABEL: Record<StoryWithdrawKind, string> = {
  WITHDRAWN: 'Withdraw the story permanently',
  CORRECTED: 'Take the story down for correction',
};

const KIND_HELP: Record<StoryWithdrawKind, string> = {
  WITHDRAWN: 'Use this when the subject withdraws consent. The story can never be published again.',
  CORRECTED:
    'The story returns to draft at a new version. Claims must be verified again before it can be republished.',
};

interface Props {
  storyId: string;
  onClose: () => void;
  onDone: (withdrawal: StoryWithdrawal) => void;
  onError: (error: StoryError) => void;
}

type Outcome = { result: StoryWithdrawal | null; error: StoryError | null };

export default function StoryWithdrawDialog({ storyId, onClose, onDone, onError }: Props) {
  const [kind, setKind] = useState<StoryWithdrawKind | ''>('');
  const send = useMemo(
    () => (input: StoryWithdrawInput, id: string) => withdrawStory(storyId, input, id),
    [storyId],
  );
  const intent = useStoryIntent(send);
  const busy = intent.status === 'submitting';
  const checking = intent.status === 'checking';

  const handle = (out: Outcome) => {
    if (out.result) onDone(out.result);
    else if (out.error && out.error.kind !== 'network') onError(out.error);
  };

  const confirm = async () => {
    if (!kind) return;
    handle(await intent.submit({ kind }));
  };

  // An unconfirmed withdrawal must not be dismissed silently.
  const close = () => {
    if (!busy && !checking) onClose();
  };

  return (
    <Dialog open onClose={close} aria-labelledby="story-withdraw-title" fullWidth maxWidth="sm">
      <DialogTitle id="story-withdraw-title">Withdraw or correct this story</DialogTitle>
      <DialogContent>
        <Stack spacing={2}>
          <Typography>
            Either choice stops any new disclosure immediately. The record of who verified,
            approved and published the story is kept.
          </Typography>
          <FormControl disabled={busy || checking} sx={CONTROL_SX}>
            <FormLabel id="story-withdraw-kind">What do you want to do?</FormLabel>
            <RadioGroup
              aria-labelledby="story-withdraw-kind"
              value={kind}
              onChange={(e) => setKind(e.target.value as StoryWithdrawKind)}
            >
              {(Object.keys(KIND_LABEL) as StoryWithdrawKind[]).map((k) => (
                <FormControlLabel key={k} value={k} control={<Radio />} label={KIND_LABEL[k]} sx={TARGET_SX} />
              ))}
            </RadioGroup>
          </FormControl>
          {kind && <Typography variant="body2">{KIND_HELP[kind]}</Typography>}
          {checking && (
            <Typography role="status">
              The answer was lost. Nothing is confirmed yet. Check the status before closing.
            </Typography>
          )}
          <IntentFeedback
            status={intent.status}
            error={intent.error}
            onCheckStatus={() => { void intent.checkStatus().then(handle); }}
          />
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={close} disabled={busy || checking} sx={TARGET_SX}>
          Cancel
        </Button>
        <Button
          variant="contained"
          color="error"
          onClick={() => void confirm()}
          disabled={!kind || busy || checking}
          sx={TARGET_SX}
        >
          {busy ? 'Sending…' : 'Confirm'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
