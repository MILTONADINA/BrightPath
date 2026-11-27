/**
 * Reply composer (FR-011). Online-only in release 1: offline, nothing is
 * saved or queued and the banner says so. A locked thread (known from the
 * server's thread state or from a THREAD_LOCKED refusal) shows a persistent
 * notice and disables the reply control with an explanation. A retry of the
 * same reply reuses its intent id, so the server returns the one receipt.
 */

import { useId, useState } from 'react';
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import LockIcon from '@mui/icons-material/Lock';
import WifiOffIcon from '@mui/icons-material/WifiOff';
import { useLmsReply } from '@/hooks/queries/useLmsDiscussion';
import { LMS_REPLY_BODY_MAX, type LmsContributionView } from '@/lib/api/lms/discussion';
import { discussionRefusal, type DiscussionRefusal } from './discussionErrors';
import { useDiscussionIntent } from './useDiscussionIntent';

export interface ReplyComposerProps {
  topicId: string;
  locked: boolean;
  offline: boolean;
  parent: LmsContributionView | null;
  onClearParent: () => void;
  onLockedLearned: () => void;
  announce: (message: string) => void;
}

export function ReplyComposer(props: ReplyComposerProps) {
  const { topicId, locked, offline, parent } = props;
  const [body, setBody] = useState('');
  const [refusal, setRefusal] = useState<DiscussionRefusal | null>(null);
  const reply = useLmsReply(topicId);
  const { intentFor, settle } = useDiscussionIntent();
  const noticeId = useId();
  const offlineId = useId();
  const fieldId = useId();

  const trimmed = body.trim();
  const tooLong = body.length > LMS_REPLY_BODY_MAX;
  const canPost = !locked && !offline && !reply.isPending && trimmed.length > 0 && !tooLong;
  const notices = [locked ? noticeId : null, offline ? offlineId : null].filter(Boolean);
  const describedBy = notices.join(' ') || undefined;
  const fieldDescribedBy = [...notices, `${fieldId}-helper-text`].join(' ');

  const post = () => {
    if (!canPost) return;
    const input = parent ? { body: trimmed, parent_id: parent.id } : { body: trimmed };
    const intentId = intentFor(input);
    setRefusal(null);
    reply.mutate(
      { input, intentId },
      {
        onSuccess: () => {
          settle();
          setBody('');
          props.onClearParent();
          props.announce('Reply posted.');
        },
        onError: (error) => {
          const r = discussionRefusal(error);
          if (r.kind === 'locked') props.onLockedLearned();
          setRefusal(r);
          props.announce(r.message);
        },
      },
    );
  };

  return (
    <Card variant="outlined" component="section" aria-label="Add a reply">
      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
        <Typography variant="subtitle1" component="h2">
          Add a reply
        </Typography>

        {locked && (
          <Alert id={noticeId} severity="info" icon={<LockIcon />}>
            <AlertTitle>This thread is locked</AlertTitle>
            Replies are closed. You can still read the permitted history, and corrections and appeals stay available.
          </Alert>
        )}

        {offline && (
          <Alert id={offlineId} severity="warning" icon={<WifiOffIcon />}>
            <AlertTitle>You are offline</AlertTitle>
            Replies need a connection. Nothing you write here is saved or queued, and an unsent reply is lost if you
            leave this page.
          </Alert>
        )}

        {parent && (
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Typography variant="body2">Replying to a contribution in this thread.</Typography>
            <Button size="small" onClick={props.onClearParent}>
              Reply to the topic instead
            </Button>
          </Box>
        )}

        <TextField
          id={fieldId}
          label="Your reply"
          value={body}
          onChange={(e) => setBody(e.target.value)}
          multiline
          minRows={3}
          disabled={locked}
          error={tooLong}
          helperText={`${body.length} / ${LMS_REPLY_BODY_MAX} characters. Plain text only.`}
          slotProps={{
            htmlInput: { maxLength: LMS_REPLY_BODY_MAX, 'aria-describedby': fieldDescribedBy },
          }}
        />

        {refusal && (
          <Alert severity={refusal.kind === 'stale' ? 'warning' : 'error'} role="alert">
            {refusal.message}
          </Alert>
        )}

        <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
          <Button variant="contained" onClick={post} disabled={!canPost} aria-describedby={describedBy}>
            {reply.isPending ? 'Posting…' : 'Post reply'}
          </Button>
        </Box>
      </CardContent>
    </Card>
  );
}
