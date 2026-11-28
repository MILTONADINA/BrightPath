/**
 * One published external community link (FR-009, US-47.6). The card always
 * shows the responsible owner, the privacy and moderation notices and the exit
 * path, plus report and withdraw controls. The provider is shown as plain text:
 * no logo, badge or "safe"/"verified" wording, and the server disclaimer says
 * BrightPath does not vouch for the provider.
 */

import * as React from 'react';
import { useMutation } from '@tanstack/react-query';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardActions from '@mui/material/CardActions';
import CardContent from '@mui/material/CardContent';
import Chip from '@mui/material/Chip';
import Link from '@mui/material/Link';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import FlagOutlinedIcon from '@mui/icons-material/FlagOutlined';
import LinkOffIcon from '@mui/icons-material/LinkOff';
import OpenInNewIcon from '@mui/icons-material/OpenInNew';
import PublicIcon from '@mui/icons-material/Public';
import {
  readAlumniCommunityError,
  reportCommunityLink,
  withdrawCommunityLink,
  type CommunityLink,
} from '@/lib/api/alumni-community';
import { sanitizeUrl } from '@/lib/security';
import { COMMUNITY_MESSAGES, NO_ENDORSEMENT_TEXT, messageForCode, type CodedMessage } from './community-copy';
import { StatusNotice } from './community-ui';
import { TARGET_SX, useIntent } from './community-ui.helpers';

type Action = 'report' | 'withdraw';

function httpsOnly(url: string): string | null {
  const safe = sanitizeUrl(url);
  return safe && safe.startsWith('https://') ? safe : null;
}

function Labelled({ label, value }: { label: string; value: string }) {
  return (
    <Box>
      <Typography variant="caption" color="text.secondary" component="div">{label}</Typography>
      <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{value}</Typography>
    </Box>
  );
}

export function CommunityLinkCard({
  link,
  currentUserId,
  onChanged,
}: {
  link: CommunityLink;
  currentUserId: string | null;
  onChanged: (linkId: string, state: string, exitPath: string) => void;
}) {
  const [action, setAction] = React.useState<Action | null>(null);
  const [reason, setReason] = React.useState('');
  const [notice, setNotice] = React.useState<CodedMessage | null>(null);
  const { intentId, renew } = useIntent();
  const href = httpsOnly(link.url);
  const published = link.state === 'PUBLISHED';

  const mutation = useMutation({
    mutationFn: (kind: Action) =>
      kind === 'report'
        ? reportCommunityLink(link.id, reason.trim(), intentId).then((r) => ({ state: 'HIDDEN', exit_path: r.exit_path }))
        : withdrawCommunityLink(link.id, reason.trim(), intentId).then((r) => ({ state: r.state, exit_path: r.exit_path })),
    onSuccess: (result, kind) => {
      setNotice({
        tone: 'success',
        text: kind === 'report'
          ? `Reported. The link is hidden while it is reviewed. Exit path for members: ${result.exit_path}`
          : `Withdrawn. Exit path for members: ${result.exit_path}`,
      });
      setAction(null);
      setReason('');
      renew();
      onChanged(link.id, result.state, result.exit_path);
    },
    onError: (error) => setNotice(messageForCode(readAlumniCommunityError(error).code, COMMUNITY_MESSAGES)),
  });

  const open = (kind: Action) => {
    setAction(kind);
    setReason('');
    setNotice(null);
    renew();
  };

  return (
    <Card variant="outlined" data-testid="community-link-card" component="article" aria-label={link.title}>
      <CardContent>
        <Stack spacing={1.5}>
          <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', flexWrap: 'wrap' }}>
            <PublicIcon aria-hidden fontSize="small" />
            <Typography variant="subtitle1" component="h3" sx={{ fontWeight: 600, flex: 1 }}>{link.title}</Typography>
            <Chip
              icon={published ? <OpenInNewIcon /> : <LinkOffIcon />}
              label={published ? 'Published' : link.state === 'HIDDEN' ? 'Hidden for review' : 'Withdrawn'}
              variant="outlined"
              color={published ? 'default' : 'warning'}
            />
          </Box>
          <Typography variant="body2">External community on {link.provider_label}</Typography>
          <Labelled label="Responsible owner" value={link.owner_principal_id === currentUserId ? 'You' : link.owner_principal_id} />
          <Labelled label="Privacy notice" value={link.privacy_notice_ref} />
          <Labelled label="Moderation notice" value={link.moderation_notice_ref} />
          <Labelled label="Exit path" value={link.exit_path} />
          <Typography variant="caption" color="text.secondary" data-testid="community-link-disclaimer">
            {link.disclaimer?.trim() || NO_ENDORSEMENT_TEXT}
          </Typography>
          {published && href && (
            <Link href={href} target="_blank" rel="noopener noreferrer nofollow" sx={{ ...TARGET_SX, display: 'inline-flex', alignItems: 'center', gap: 0.5 }}>
              Open community (leaves BrightPath) <OpenInNewIcon fontSize="small" aria-hidden />
            </Link>
          )}
          {action && (
            <TextField
              label={action === 'report' ? 'What is unsafe about this link?' : 'Reason for withdrawing'}
              value={reason}
              onChange={(e) => { setReason(e.target.value); renew(); }}
              required
              multiline
              minRows={2}
              helperText="3 to 1000 characters"
              slotProps={{ htmlInput: { maxLength: 1000 } }}
            />
          )}
          <StatusNotice message={notice} testId="community-link-card-status" />
        </Stack>
      </CardContent>
      <CardActions sx={{ flexWrap: 'wrap', gap: 1 }}>
        {action ? (
          <>
            <Button
              variant="contained"
              color={action === 'withdraw' ? 'error' : 'primary'}
              sx={TARGET_SX}
              disabled={reason.trim().length < 3 || mutation.isPending}
              onClick={() => mutation.mutate(action)}
            >
              {action === 'report' ? 'Send report' : 'Confirm withdraw'}
            </Button>
            <Button sx={TARGET_SX} onClick={() => setAction(null)} disabled={mutation.isPending}>Cancel</Button>
          </>
        ) : (
          <>
            <Button startIcon={<FlagOutlinedIcon />} sx={TARGET_SX} onClick={() => open('report')} disabled={!published}>
              Report
            </Button>
            <Button startIcon={<LinkOffIcon />} color="error" sx={TARGET_SX} onClick={() => open('withdraw')} disabled={link.state === 'WITHDRAWN'}>
              Withdraw
            </Button>
          </>
        )}
      </CardActions>
    </Card>
  );
}
