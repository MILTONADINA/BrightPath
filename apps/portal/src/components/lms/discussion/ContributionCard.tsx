/**
 * One contribution exactly as the server projected it. The browser never
 * hides or reveals bytes: `body` is null when the server withholds it, and
 * the state, pin and endorsement are rendered from the server's fields with
 * text labels (never colour alone).
 */

import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Chip from '@mui/material/Chip';
import Typography from '@mui/material/Typography';
import PushPinIcon from '@mui/icons-material/PushPin';
import VerifiedIcon from '@mui/icons-material/Verified';
import VisibilityOffIcon from '@mui/icons-material/VisibilityOff';
import { format } from 'date-fns';
import type { LmsContributionView } from '@/lib/api/lms/discussion';
import { AppealPanel } from './AppealPanel';
import { CurationActions } from './CurationActions';
import type { DiscussionGrants } from './discussionGrants';
import { ModerationActions } from './ModerationActions';

export interface ContributionCardProps {
  topicId: string;
  item: LmsContributionView;
  grants: DiscussionGrants;
  offline: boolean;
  canReply: boolean;
  announce: (message: string) => void;
  onReplyTo: (item: LmsContributionView) => void;
}

const WITHHELD_TEXT: Record<'quarantined' | 'withheld', string> = {
  quarantined: 'A moderator quarantined this contribution. Its text is withheld.',
  withheld: 'This reply is withheld because a contribution above it was quarantined.',
};

function when(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : format(d, 'd MMM yyyy, HH:mm');
}

export function ContributionCard(props: ContributionCardProps) {
  const { topicId, item, grants, offline, announce } = props;
  const isRoot = item.parent_id === null;
  const headingId = `contribution-${item.id}`;
  const endorsed = item.endorsed_version !== null;

  return (
    <Card
      component="article"
      variant="outlined"
      aria-labelledby={headingId}
      sx={{ ml: isRoot ? 0 : { xs: 1, sm: 3 } }}
      data-state={item.state}
    >
      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1 }}>
          <Typography id={headingId} variant="subtitle2" component="h3">
            {isRoot ? 'Topic' : 'Reply'}
          </Typography>
          <Typography variant="caption" color="text.secondary">
            {when(item.created_at)} · version {item.version}
          </Typography>
          {item.pinned && <Chip size="small" icon={<PushPinIcon />} label="Pinned" variant="outlined" />}
          {endorsed && (
            <Chip
              size="small"
              icon={<VerifiedIcon />}
              label={`Endorsed answer (version ${item.endorsed_version})`}
              variant="outlined"
            />
          )}
          {item.state !== 'visible' && (
            <Chip
              size="small"
              icon={<VisibilityOffIcon />}
              label={item.state === 'quarantined' ? 'Quarantined' : 'Withheld'}
              variant="outlined"
            />
          )}
        </Box>

        {item.state === 'visible' && item.body !== null ? (
          <Typography component="p" sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
            {item.body}
          </Typography>
        ) : (
          <Typography component="p" color="text.secondary" sx={{ fontStyle: 'italic' }}>
            {item.state === 'visible'
              ? 'The text of this contribution is not available.'
              : WITHHELD_TEXT[item.state]}
          </Typography>
        )}

        <AppealPanel topicId={topicId} item={item} grants={grants} offline={offline} announce={announce} />

        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, alignItems: 'center' }}>
          {props.canReply && item.state === 'visible' && (
            <Button size="small" onClick={() => props.onReplyTo(item)} disabled={offline}>
              Reply to this
            </Button>
          )}
          <CurationActions
            topicId={topicId}
            target={{ kind: 'contribution', item }}
            grants={grants}
            offline={offline}
            announce={announce}
          />
          <ModerationActions topicId={topicId} item={item} grants={grants} offline={offline} announce={announce} />
        </Box>
      </CardContent>
    </Card>
  );
}
