// Step 1: save a draft. A draft is never disclosed to anyone.
// The subject is identified by alumni record id. No alumni picker is wired
// here (open question in .git/p5-stage notes): the id may arrive as the
// ?subject= query parameter from the alumni record screen.

import { useMemo, useState, type FormEvent } from 'react';
import { Button, Stack, TextField, Typography } from '@mui/material';
import {
  createStoryDraft,
  STORY_BODY_MAX,
  STORY_BODY_MIN,
  STORY_HEADLINE_MAX,
  STORY_HEADLINE_MIN,
  type StoryDraft,
  type StoryDraftInput,
} from '@/lib/api/alumni-success-stories';
import { TARGET_SX, isUuid } from '../mentorship/mentorship-ui.helpers';
import type { StoryError } from './story-errors';
import { IntentFeedback } from './story-ui';
import { useStoryIntent } from './useStoryIntent';

interface Props {
  draft: StoryDraft | null;
  initialSubject: string;
  disabled: boolean;
  onSaved: (draft: StoryDraft) => void;
  onError: (error: StoryError) => void;
}

export default function StoryDraftStep({ draft, initialSubject, disabled, onSaved, onError }: Props) {
  const [subject, setSubject] = useState(initialSubject);
  const [headline, setHeadline] = useState('');
  const [body, setBody] = useState('');
  const [touched, setTouched] = useState(false);
  const send = useMemo(() => (input: StoryDraftInput, id: string) => createStoryDraft(input, id), []);
  const intent = useStoryIntent(send);
  const busy = intent.status === 'submitting';

  if (draft) {
    return (
      <Stack spacing={1} data-testid="story-draft-saved">
        <Typography role="status">Draft saved. It is not disclosed to anyone.</Typography>
        <Typography variant="subtitle2" component="p">
          Headline
        </Typography>
        <Typography>{draft.headline}</Typography>
        <Typography variant="subtitle2" component="p">
          Story text
        </Typography>
        <Typography sx={{ whiteSpace: 'pre-wrap' }}>{draft.body}</Typography>
      </Stack>
    );
  }

  const h = headline.trim();
  const b = body.trim();
  const subjectError = touched && !isUuid(subject.trim()) ? 'Enter the alumni record id of the person in the story.' : '';
  const headlineError =
    touched && (h.length < STORY_HEADLINE_MIN || h.length > STORY_HEADLINE_MAX)
      ? `Use ${STORY_HEADLINE_MIN} to ${STORY_HEADLINE_MAX} characters.`
      : '';
  const bodyError =
    touched && (b.length < STORY_BODY_MIN || b.length > STORY_BODY_MAX)
      ? `Use ${STORY_BODY_MIN} to ${STORY_BODY_MAX} characters.`
      : '';

  const handle = (out: { result: StoryDraft | null; error: StoryError | null }) => {
    if (out.result) onSaved(out.result);
    else if (out.error && out.error.kind !== 'network') onError(out.error);
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setTouched(true);
    const valid =
      isUuid(subject.trim()) &&
      h.length >= STORY_HEADLINE_MIN &&
      h.length <= STORY_HEADLINE_MAX &&
      b.length >= STORY_BODY_MIN &&
      b.length <= STORY_BODY_MAX;
    if (!valid) return;
    handle(await intent.submit({ subject_alumni_id: subject.trim(), headline: h, body: b }));
  };

  return (
    <Stack component="form" spacing={2} onSubmit={(e) => { void submit(e); }} noValidate aria-label="Story draft">
      <TextField
        label="Alumni record id of the person in the story"
        value={subject}
        onChange={(e) => setSubject(e.target.value)}
        error={!!subjectError}
        helperText={subjectError || 'The story is about this alumnus. Their consent is recorded in a later step.'}
        required
        disabled={disabled || busy || intent.status === 'checking'}
      />
      <TextField
        label="Headline"
        value={headline}
        onChange={(e) => setHeadline(e.target.value)}
        error={!!headlineError}
        helperText={headlineError || `${h.length} of ${STORY_HEADLINE_MAX} characters`}
        slotProps={{ htmlInput: { maxLength: STORY_HEADLINE_MAX } }}
        required
        disabled={disabled || busy || intent.status === 'checking'}
      />
      <TextField
        label="Story text"
        value={body}
        onChange={(e) => setBody(e.target.value)}
        error={!!bodyError}
        helperText={bodyError || `${b.length} of ${STORY_BODY_MAX} characters`}
        slotProps={{ htmlInput: { maxLength: STORY_BODY_MAX } }}
        multiline
        minRows={5}
        required
        disabled={disabled || busy || intent.status === 'checking'}
      />
      <IntentFeedback
        status={intent.status}
        error={intent.error}
        onCheckStatus={() => { void intent.checkStatus().then(handle); }}
      />
      <Button
        type="submit"
        variant="contained"
        disabled={disabled || busy || intent.status === 'checking'}
        sx={{ ...TARGET_SX, alignSelf: 'flex-start' }}
      >
        {busy ? 'Saving draft…' : 'Save draft'}
      </Button>
    </Stack>
  );
}
