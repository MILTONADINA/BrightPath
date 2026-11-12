/**
 * One forum on the Discussion Forums page, with the feature-67 topic entry
 * (FR-001, US-67.1): "New topic" opens the draft dialog, and each draft saved
 * in this session gets its own publish control. Drafts listed here are only
 * the server receipts of this session; nothing is stored in the browser.
 * Opening the forum and starting a topic are separate buttons, so no
 * interactive control is nested inside another.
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
import ChatBubbleIcon from '@mui/icons-material/ChatBubble';
import ForumIcon from '@mui/icons-material/Forum';
import LockIcon from '@mui/icons-material/Lock';
import PersonIcon from '@mui/icons-material/Person';
import type { DiscussionForum } from '@/lib/api/lms/materials';
import type { LmsTransitionView } from '@/lib/api/lms/topics';
import { PublishTopicButton } from './PublishTopicButton';
import { TopicDraftDialog } from './TopicDraftDialog';

export type ForumCardData = DiscussionForum & {
  post_count?: number | null;
  participant_count?: number | null;
  last_post_at?: string | null;
};

export interface ForumTopicCardProps {
  forum: ForumCardData;
  onOpen: (forumId: string) => void;
}

function lastActivity(value?: string | null): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}

export function ForumTopicCard({ forum, onOpen }: ForumTopicCardProps) {
  const [dialogOpen, setDialogOpen] = useState(false);
  const newTopicRef = useRef<HTMLButtonElement | null>(null);
  const [drafts, setDrafts] = useState<LmsTransitionView[]>([]);
  const [announcement, setAnnouncement] = useState('');
  const activity = lastActivity(forum.last_post_at);
  const titleId = `forum-card-title-${forum.id}`;

  const onDrafted = (draft: LmsTransitionView) => {
    setDrafts((current) =>
      current.some((d) => d.object_id === draft.object_id) ? current : [...current, draft],
    );
    setDialogOpen(false);
    setAnnouncement('Topic draft saved. It stays hidden until you publish it.');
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
          {forum.is_locked && (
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
        <Box sx={{ display: 'flex', justifyContent: 'space-between', mt: 2, fontSize: '0.875rem', color: 'text.secondary' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
            <ChatBubbleIcon sx={{ height: 16, width: 16 }} aria-hidden />
            <span>{forum.post_count ?? 0} posts</span>
          </Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
            <PersonIcon sx={{ height: 16, width: 16 }} aria-hidden />
            <span>{forum.participant_count ?? 0} participants</span>
          </Box>
        </Box>
        {activity && (
          <Typography variant="caption" color="text.secondary" component="p" sx={{ mt: 1 }}>
            Last activity: {activity}
          </Typography>
        )}
        {drafts.length > 0 && (
          <Box component="ul" aria-label={`Topic drafts in ${forum.title}`} sx={{ listStyle: 'none', p: 0, m: 0, mt: 2, display: 'grid', gap: 2 }}>
            {drafts.map((draft) => (
              <Box component="li" key={draft.object_id}>
                <PublishTopicButton topicId={draft.object_id} baseVersion={draft.result_version} />
              </Box>
            ))}
          </Box>
        )}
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
      </CardActions>
      <TopicDraftDialog
        open={dialogOpen}
        forumId={forum.id}
        forumTitle={forum.title}
        onClose={() => setDialogOpen(false)}
        onDrafted={onDrafted}
        returnFocusRef={newTopicRef}
      />
    </Card>
  );
}

export default ForumTopicCard;
