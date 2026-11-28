// Step 5: preview exactly the approved, selected fields and publish.
// Publish stays disabled until the server has confirmed a claim verification
// of the current version and a current subject authority (and the settings
// are complete). The server re-checks everything and may still refuse.

import { useMemo } from 'react';
import { Alert, Box, Button, Paper, Stack, Typography } from '@mui/material';
import {
  publishStory,
  type StoryPublication,
  type StoryPublishInput,
} from '@/lib/api/alumni-success-stories';
import { TARGET_SX, formatDate } from '../mentorship/mentorship-ui.helpers';
import type { StoryError } from './story-errors';
import {
  AUDIENCE_LABEL,
  expiryIso,
  previewLines,
  publishBlockers,
  type PublishSettings,
  type StoryEditorState,
} from './story-state';
import { IntentFeedback } from './story-ui';
import { useStoryIntent } from './useStoryIntent';

interface Props {
  editor: StoryEditorState;
  settings: PublishSettings;
  disabled: boolean;
  onPublished: (publication: StoryPublication) => void;
  onError: (error: StoryError) => void;
}

type Outcome = { result: StoryPublication | null; error: StoryError | null };

export default function StoryPreviewPublish({ editor, settings, disabled, onPublished, onError }: Props) {
  const storyId = editor.draft?.id ?? '';
  const send = useMemo(
    () => (input: StoryPublishInput, id: string) => publishStory(storyId, input, id),
    [storyId],
  );
  const intent = useStoryIntent(send);
  const busy = intent.status === 'submitting';
  const checking = intent.status === 'checking';
  const blockers = publishBlockers(editor, settings, new Date());
  const lines = previewLines(editor, settings.fields);

  const handle = (out: Outcome) => {
    if (out.result) onPublished(out.result);
    // A publication denial stays on this step (shown below); others go up.
    else if (out.error && out.error.kind !== 'network' && out.error.kind !== 'publication-denied') {
      onError(out.error);
    }
  };

  const publish = async () => {
    const expires = expiryIso(settings.expiryDate);
    if (blockers.length > 0 || !settings.audience || !expires) return;
    handle(await intent.submit({ audience: settings.audience, fields: lines.map((l) => l.field), expires_at: expires }));
  };

  const pub = editor.publication;
  if (editor.state === 'PUBLISHED' && pub && !pub.withdrawn_at) {
    return (
      <Alert severity="success" role="status" data-testid="story-published">
        Published to {pub.audience ? AUDIENCE_LABEL[pub.audience] : 'the chosen audience'} until{' '}
        {formatDate(pub.expires_at)}. Only the approved fields are disclosed.
      </Alert>
    );
  }

  return (
    <Stack spacing={2}>
      <Typography variant="body2">
        The preview shows exactly what will be disclosed and nothing else.
        {settings.audience ? ` Audience: ${AUDIENCE_LABEL[settings.audience]}.` : ''}
        {expiryIso(settings.expiryDate) ? ` Shown until the end of ${formatDate(expiryIso(settings.expiryDate))}.` : ''}
      </Typography>
      <Paper variant="outlined" sx={{ p: 2 }} data-testid="story-preview" aria-label="Preview of the published story">
        {lines.length === 0 ? (
          <Typography>Nothing to preview. Choose approved fields in the previous step.</Typography>
        ) : (
          <Stack component="dl" spacing={1} sx={{ m: 0 }}>
            {lines.map((l) => (
              <Box key={l.field}>
                <Typography component="dt" variant="subtitle2">
                  {l.label}
                </Typography>
                <Typography component="dd" sx={{ m: 0, whiteSpace: 'pre-wrap' }}>
                  {l.value ?? 'Taken from the alumni record when the story is shown; not readable in this editor.'}
                </Typography>
              </Box>
            ))}
          </Stack>
        )}
      </Paper>
      {blockers.length > 0 && (
        <Box role="status" data-testid="story-publish-blockers">
          <Typography variant="subtitle2" component="p">
            Publishing is not available yet:
          </Typography>
          <Stack component="ul" spacing={0.5} sx={{ m: 0, pl: 3 }}>
            {blockers.map((b) => (
              <Typography component="li" variant="body2" key={b}>
                {b}
              </Typography>
            ))}
          </Stack>
        </Box>
      )}
      <IntentFeedback
        status={intent.status}
        error={intent.error}
        onCheckStatus={() => { void intent.checkStatus().then(handle); }}
      />
      <Button
        variant="contained"
        onClick={() => void publish()}
        disabled={disabled || busy || checking || blockers.length > 0}
        sx={{ ...TARGET_SX, alignSelf: 'flex-start' }}
      >
        {busy ? 'Publishing…' : 'Publish story'}
      </Button>
    </Stack>
  );
}
