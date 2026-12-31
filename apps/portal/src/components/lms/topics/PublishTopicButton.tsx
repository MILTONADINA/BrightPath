/**
 * Publish control for one topic draft (feature 67, FR-001, US-67.1). The
 * request carries only the draft version it acts on (compare-and-set) and a
 * durable intent; it never carries an audience. The server re-derives the
 * audience at publication and denies when the author has been revoked
 * (`LMS.DISCUSSION.AUDIENCE_DENIED`) or the draft moved on
 * (`LMS.MODERATION.STALE_VERSION`); both are shown by code with text, never by
 * colour alone, and announced through a live region.
 */

import { useSingleFlightMutation } from '@/hooks/useSingleFlightMutation';
import { useRef, useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import { usePublishLmsTopic } from '@/hooks/queries/useLmsTopics';
import { newLmsIntentId, type LmsTransitionView } from '@/lib/api/lms/topics';
import { describeLmsFailure, useLmsOnline } from './lmsDiscussionErrors';

export interface PublishTopicButtonProps {
  topicId: string;
  /** The draft's `result_version` as returned by the server. */
  baseVersion: number;
  onPublished?: (view: LmsTransitionView) => void;
}

export function PublishTopicButton({ topicId, baseVersion, onPublished }: PublishTopicButtonProps) {
  const online = useLmsOnline();
  const publish = usePublishLmsTopic();
  const send = useSingleFlightMutation(publish.mutate);
  const [announcement, setAnnouncement] = useState('');
  const [published, setPublished] = useState<LmsTransitionView | null>(null);
  const intent = useRef<{ key: string; id: string } | null>(null);
  const failure = publish.error ? describeLmsFailure(publish.error) : null;
  // A denial that cannot succeed on retry keeps the control disabled.
  const terminal =
    failure?.kind === 'audience_denied' ||
    failure?.kind === 'stale' ||
    failure?.kind === 'not_draft' ||
    failure?.kind === 'unavailable';

  const run = () => {
    if (publish.isPending || published || terminal || !online) return;
    const key = `${topicId}:${baseVersion}`;
    if (!intent.current || intent.current.key !== key) {
      intent.current = { key, id: newLmsIntentId() };
    }
    setAnnouncement('Publishing topic…');
    send(
      { topicId, baseVersion, intentId: intent.current.id },
      {
        onSuccess: (view) => {
          setPublished(view);
          setAnnouncement(
            'Topic published. It is visible only to the current class or course audience derived by the server.',
          );
          onPublished?.(view);
        },
        // The error Alert (role="alert") announces the coded denial itself.
        onError: () => setAnnouncement(''),
      },
    );
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
      <Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
        Draft saved (version {baseVersion}). Only you can see it. Publishing
        shows it to the people who are current participants at that moment.
      </Box>
      <Box>
        <Button
          variant="contained"
          size="small"
          onClick={run}
          disabled={publish.isPending || Boolean(published) || terminal || !online}
          aria-describedby={`lms-publish-status-${topicId}`}
        >
          {published ? 'Published' : publish.isPending ? 'Publishing…' : 'Publish topic'}
        </Button>
      </Box>
      {!online && !published && (
        <Alert severity="warning">You are offline. Publishing needs a connection; nothing is queued.</Alert>
      )}
      {failure && (
        <Alert severity={failure.kind === 'unavailable' ? 'info' : 'error'} data-error-code={failure.code}>
          {failure.message}
        </Alert>
      )}
      {published && (
        <Alert severity="success">
          Published (version {published.result_version}). The audience was derived by the server.
        </Alert>
      )}
      <Box
        id={`lms-publish-status-${topicId}`}
        role="status"
        aria-live="polite"
        sx={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}
      >
        {announcement}
      </Box>
    </Box>
  );
}

export default PublishTopicButton;
