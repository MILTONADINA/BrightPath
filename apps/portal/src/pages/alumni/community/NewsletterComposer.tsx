/**
 * Newsletter composer (FR-005, US-47.3). Staff compose a DRAFT from approved
 * content blocks only: institution updates, events and achievements. There is
 * no free-form, fundraising or urgent block. Composing never approves or sends;
 * approval is a separate act with its own capability (NewsletterApprover).
 */

import * as React from 'react';
import { useMutation } from '@tanstack/react-query';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import AddIcon from '@mui/icons-material/Add';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import ScheduleIcon from '@mui/icons-material/Schedule';
import {
  NEWSLETTER_CONTENT_KINDS,
  composeNewsletter,
  readAlumniCommunityError,
  type NewsletterContentKind,
  type NewsletterState,
} from '@/lib/api/alumni-community';
import {
  CONTENT_KIND_LABELS,
  NEWSLETTER_FREQUENCY_TEXT,
  NEWSLETTER_MESSAGES,
  messageForCode,
  type CodedMessage,
} from './community-copy';
import { StatusNotice } from './community-ui';
import { TARGET_SX, useIntent } from './community-ui.helpers';

const MAX_BLOCKS = 50;
const MAX_BODY = 5000;

interface Block {
  key: number;
  kind: NewsletterContentKind;
  body: string;
}

export interface ComposedDraft extends NewsletterState {
  title: string;
}

export function NewsletterFrequencyIndicator() {
  return (
    <Box
      data-testid="newsletter-frequency-indicator"
      sx={{ display: 'flex', gap: 1, alignItems: 'flex-start', p: 1.5, borderRadius: 1, bgcolor: 'action.hover' }}
    >
      <ScheduleIcon aria-hidden sx={{ mt: 0.25 }} />
      <Typography variant="body2">
        <strong>Frequency: </strong>
        {NEWSLETTER_FREQUENCY_TEXT}
      </Typography>
    </Box>
  );
}

export function NewsletterComposer({
  organizationId,
  onComposed,
}: {
  organizationId: string | null;
  onComposed: (draft: ComposedDraft) => void;
}) {
  const [title, setTitle] = React.useState('');
  const [blocks, setBlocks] = React.useState<Block[]>([]);
  const [notice, setNotice] = React.useState<CodedMessage | null>(null);
  const nextKey = React.useRef(0);
  const { intentId, renew } = useIntent();

  const edit = (fn: () => void) => {
    fn();
    renew(); // content changed: a new request needs a new intent
    setNotice(null);
  };
  const addBlock = (kind: NewsletterContentKind) =>
    edit(() => setBlocks((b) => (b.length >= MAX_BLOCKS ? b : [...b, { key: nextKey.current++, kind, body: '' }])));
  const removeBlock = (key: number) => edit(() => setBlocks((b) => b.filter((x) => x.key !== key)));
  const setBody = (key: number, body: string) =>
    edit(() => setBlocks((b) => b.map((x) => (x.key === key ? { ...x, body } : x))));

  const titleOk = title.trim().length >= 3 && title.trim().length <= 200;
  const blocksOk = blocks.length > 0 && blocks.every((b) => b.body.trim().length > 0 && b.body.length <= MAX_BODY);
  const canSubmit = !!organizationId && titleOk && blocksOk;

  const mutation = useMutation({
    mutationFn: () =>
      composeNewsletter(
        {
          organization_id: organizationId as string,
          title: title.trim(),
          items: blocks.map((b) => ({ kind: b.kind, body: b.body.trim() })),
        },
        intentId,
      ),
    onSuccess: (draft) => {
      onComposed({ ...draft, title: title.trim() });
      setNotice({
        tone: 'success',
        text: `Draft saved (reference ${draft.id}, version ${draft.version}). It still needs a separate approval before anything is queued.`,
      });
      setTitle('');
      setBlocks([]);
      renew();
    },
    onError: (error) => setNotice(messageForCode(readAlumniCommunityError(error).code, NEWSLETTER_MESSAGES)),
  });

  return (
    <Paper variant="outlined" sx={{ p: 2 }} component="section" aria-labelledby="newsletter-compose-heading">
      <Stack spacing={2}>
        <Typography id="newsletter-compose-heading" variant="h6" component="h2">
          Compose newsletter
        </Typography>
        <NewsletterFrequencyIndicator />
        {!organizationId && (
          <StatusNotice message={{ tone: 'warning', text: 'Choose a school before composing a newsletter.' }} />
        )}
        <TextField
          label="Title"
          value={title}
          required
          onChange={(e) => edit(() => setTitle(e.target.value))}
          helperText="3 to 200 characters"
          slotProps={{ htmlInput: { maxLength: 200 }, input: { sx: TARGET_SX } }}
        />
        <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap aria-label="Add an approved content block">
          {NEWSLETTER_CONTENT_KINDS.map((kind) => (
            <Button
              key={kind}
              variant="outlined"
              startIcon={<AddIcon />}
              onClick={() => addBlock(kind)}
              disabled={blocks.length >= MAX_BLOCKS}
              sx={TARGET_SX}
            >
              {CONTENT_KIND_LABELS[kind]}
            </Button>
          ))}
        </Stack>
        {blocks.length === 0 && (
          <Typography variant="body2" color="text.secondary">
            No content yet. Add an institution update, event or achievement.
          </Typography>
        )}
        {blocks.map((block, index) => (
          <Box key={block.key} sx={{ display: 'flex', gap: 1, alignItems: 'flex-start' }} data-testid="newsletter-block">
            <TextField
              label={`${index + 1}. ${CONTENT_KIND_LABELS[block.kind]}`}
              value={block.body}
              required
              multiline
              minRows={2}
              fullWidth
              onChange={(e) => setBody(block.key, e.target.value)}
              slotProps={{ htmlInput: { maxLength: MAX_BODY } }}
            />
            <IconButton
              aria-label={`Remove ${CONTENT_KIND_LABELS[block.kind]} block ${index + 1}`}
              onClick={() => removeBlock(block.key)}
              sx={TARGET_SX}
            >
              <DeleteOutlineIcon />
            </IconButton>
          </Box>
        ))}
        <StatusNotice message={notice} testId="newsletter-compose-status" />
        <Box>
          <Button
            variant="contained"
            onClick={() => mutation.mutate()}
            disabled={!canSubmit || mutation.isPending}
            sx={TARGET_SX}
          >
            {mutation.isPending ? 'Saving draft...' : 'Save draft'}
          </Button>
        </Box>
      </Stack>
    </Paper>
  );
}
