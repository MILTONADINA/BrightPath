/**
 * Topic draft dialog (feature 67, FR-001, US-67.1). Saves a draft through the
 * backend; a draft is invisible to every reader until an authorized
 * publication. The dialog never asks who should see the topic: the audience
 * is derived by the server from current class/course relationships when the
 * topic is published. Online-only: offline, the save control is disabled and
 * nothing is queued. Focus returns to the opening control after closing.
 */

import { useRef, useState, type RefObject } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogTitle from '@mui/material/DialogTitle';
import TextField from '@mui/material/TextField';
import { useDraftLmsTopic } from '@/hooks/queries/useLmsTopics';
import {
  LMS_TOPIC_BODY_MAX,
  newLmsIntentId,
  type LmsTransitionView,
} from '@/lib/api/lms/topics';
import { describeLmsFailure, useLmsOnline } from './lmsDiscussionErrors';

export interface TopicDraftDialogProps {
  open: boolean;
  forumId: string;
  forumTitle: string;
  onClose: () => void;
  onDrafted: (draft: LmsTransitionView) => void;
  /** The control that opened the dialog; focus returns to it once the dialog has closed. */
  returnFocusRef?: RefObject<HTMLElement | null>;
}

export function TopicDraftDialog({
  open,
  forumId,
  forumTitle,
  onClose,
  onDrafted,
  returnFocusRef,
}: TopicDraftDialogProps) {
  const [body, setBody] = useState('');
  const [status, setStatus] = useState('');
  const intent = useRef<{ body: string; id: string } | null>(null);
  const online = useLmsOnline();
  const draft = useDraftLmsTopic();
  const failure = draft.error ? describeLmsFailure(draft.error) : null;
  const trimmed = body.trim();
  const tooLong = body.length > LMS_TOPIC_BODY_MAX;
  const canSave = online && trimmed.length > 0 && !tooLong && !draft.isPending;

  const close = () => {
    if (draft.isPending) return;
    setBody('');
    setStatus('');
    intent.current = null;
    draft.reset();
    onClose();
  };

  const save = () => {
    if (!canSave) return;
    // One intent per user action: a retry of the same text reuses it, so the
    // server returns the recorded draft rather than creating a second one.
    if (!intent.current || intent.current.body !== body) {
      intent.current = { body, id: newLmsIntentId() };
    }
    setStatus('Saving draft…');
    draft.mutate(
      { forumId, body, intentId: intent.current.id },
      {
        onSuccess: (view) => {
          setStatus('Draft saved. It is not visible to anyone until it is published.');
          intent.current = null;
          setBody('');
          draft.reset();
          onDrafted(view);
        },
        // The error Alert (role="alert") announces the coded denial itself.
        onError: () => setStatus(''),
      },
    );
  };

  return (
    <Dialog
      open={open}
      onClose={close}
      aria-labelledby="lms-topic-draft-title"
      aria-describedby="lms-topic-draft-description"
      fullWidth
      maxWidth="sm"
      disableRestoreFocus={Boolean(returnFocusRef)}
      slotProps={{ transition: { onExited: () => returnFocusRef?.current?.focus() } }}
    >
      <DialogTitle id="lms-topic-draft-title">New topic in {forumTitle}</DialogTitle>
      <DialogContent>
        <DialogContentText id="lms-topic-draft-description" sx={{ mb: 2 }}>
          The topic is saved as a draft that nobody else can see. When it is
          published, the server decides who sees it from the current class or
          course participants.
        </DialogContentText>
        {!online && (
          <Alert severity="warning" sx={{ mb: 2 }}>
            You are offline. Drafts are saved online only; nothing is queued,
            and unsaved text is lost when you close this dialog.
          </Alert>
        )}
        <TextField
          id="lms-topic-draft-body"
          label="Topic text"
          value={body}
          onChange={(e) => setBody(e.target.value)}
          multiline
          minRows={5}
          fullWidth
          required
          error={tooLong}
          slotProps={{ htmlInput: { 'aria-describedby': 'lms-topic-draft-count' } }}
        />
        <Box
          id="lms-topic-draft-count"
          sx={{ mt: 0.5, fontSize: '0.75rem', color: tooLong ? 'error.main' : 'text.secondary' }}
        >
          {body.length.toLocaleString()} of {LMS_TOPIC_BODY_MAX.toLocaleString()} characters
          {tooLong ? ' — too long' : ''}
        </Box>
        {failure && (
          <Alert severity={failure.kind === 'unavailable' ? 'info' : 'error'} sx={{ mt: 2 }}>
            {failure.message}
          </Alert>
        )}
        <Box
          role="status"
          aria-live="polite"
          sx={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}
        >
          {status}
        </Box>
      </DialogContent>
      <DialogActions>
        <Button onClick={close} disabled={draft.isPending}>
          Cancel
        </Button>
        <Button variant="contained" onClick={save} disabled={!canSave}>
          {draft.isPending ? 'Saving…' : 'Save draft'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

export default TopicDraftDialog;
