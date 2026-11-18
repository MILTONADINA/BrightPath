/**
 * One forum on the Discussion Forums page, with the feature-67 topic entry
 * (FR-001, US-67.1): "New topic" opens the draft dialog, and each draft saved
 * in this session gets its own publish control. Drafts listed here are only
 * the server receipts of this session; nothing is stored in the browser.
 * Opening the forum and starting a topic are separate buttons, so no
 * interactive control is nested inside another.
 *
 * "New topic" renders only when the server lists the exact
 * `lms.discussion.topic.draft` capability on this forum, and each publish
 * control only with `lms.discussion.topic.publish`; a missing list grants
 * nothing (deny by default). The server still re-checks both.
 */

import { useRef, useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardActions from '@mui/material/CardActions';
import CardContent from '@mui/material/CardContent';
import Chip from '@mui/material/Chip';
import Typography from '@mui/material/Typography';
import AddIcon from '@mui/icons-material/Add';
import ForumIcon from '@mui/icons-material/Forum';
import LockIcon from '@mui/icons-material/Lock';
import { useQueryClient } from '@tanstack/react-query';
import type { LmsForumView } from '@/lib/api/lms/topics';
import { lmsTopicKeys } from '@/hooks/queries/useLmsTopics';
import { TopicDraftDialog } from './TopicDraftDialog';

export type ForumCardData = LmsForumView;

export const LMS_TOPIC_CAP = {
  DRAFT: 'lms.discussion.topic.draft',
  PUBLISH: 'lms.discussion.topic.publish',
} as const;

export function forumGrants(forum: LmsForumView, cap: string): boolean {
  return Array.isArray(forum.viewer_capabilities) && forum.viewer_capabilities.includes(cap);
}

export interface ForumTopicCardProps {
  forum: ForumCardData;
  onOpen: (forumId: string) => void;
}

export function ForumTopicCard({ forum, onOpen }: ForumTopicCardProps) {
  const [dialogOpen, setDialogOpen] = useState(false);
  const newTopicRef = useRef<HTMLButtonElement | null>(null);
  const queryClient = useQueryClient();
  const [announcement, setAnnouncement] = useState('');
  const mayDraft = forumGrants(forum, LMS_TOPIC_CAP.DRAFT);
  const titleId = `forum-card-title-${forum.id}`;

  // OP-DEDUP-FU-PORTAL-TOPICS: the feature 68 topic model has no draft step,
  // so a saved topic is re-read from the server list rather than published here.
  const onDrafted = () => {
    setDialogOpen(false);
    setAnnouncement('Topic saved.');
    void queryClient.invalidateQueries({ queryKey: lmsTopicKeys.forumTopics(forum.id) });
  };

  return (
    <Card variant="outlined" component="article" aria-labelledby={titleId}>
      <CardContent>
        <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 1 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <ForumIcon sx={{ height: 20, width: 20, color: 'primary.main' }} aria-hidden />
            <Typography id={titleId} component="h3" sx={{ fontSize: '1rem', fontWeight: 600 }}>
              {forum.title}
            </Typography>
          </Box>
          {forum.forum_locked && (
            <Chip size="small" icon={<LockIcon aria-hidden />} label="Locked" variant="outlined" />
          )}
        </Box>
        <Typography
          variant="body2"
          color="text.secondary"
          sx={{ mt: 1, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}
        >
          {forum.description || 'No description'}
        </Typography>
        <Box
          role="status"
          aria-live="polite"
          sx={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}
        >
          {announcement}
        </Box>
      </CardContent>
      <CardActions>
        <Button size="small" onClick={() => onOpen(forum.id)} aria-describedby={titleId}>
          Open forum
        </Button>
        {mayDraft && (
          <Button
            ref={newTopicRef}
            size="small"
            startIcon={<AddIcon aria-hidden />}
            onClick={() => setDialogOpen(true)}
            aria-haspopup="dialog"
            aria-describedby={titleId}
          >
            New topic
          </Button>
        )}
      </CardActions>
      {mayDraft && (
        <TopicDraftDialog
          open={dialogOpen}
          forumId={forum.id}
          forumTitle={forum.title}
          onClose={() => setDialogOpen(false)}
          onDrafted={onDrafted}
          returnFocusRef={newTopicRef}
        />
      )}
    </Card>
  );
}

export default ForumTopicCard;
