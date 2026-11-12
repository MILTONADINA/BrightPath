/**
 * BPB-ALUMNI-PROFILE-CONSENT US-50.2 / FR-011 — Grants and Directory panels of
 * the staff consent record.
 *
 * Grants: each purpose (directory, mentorship, recruitment, research,
 * fundraising) reads "Not granted", "Granted until <date>" or "Withdrawn"
 * (and "Expired" when the server says so), as text plus an icon — never colour
 * alone. Staff cannot toggle an alumnus's grants, so there are no controls.
 *
 * Directory: the lifecycle state (private by default) and whether the profile
 * is discoverable right now as the server evaluated it; a stale publication is
 * shown as not discoverable. The versioned history stays attributable (actor
 * kind, authority, time). Staff directory transitions (eligible, suspend,
 * correct) are not rendered: no capability is granted (deny by default).
 */
import Box from '@mui/material/Box';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import Typography from '@mui/material/Typography';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import RemoveCircleOutlineIcon from '@mui/icons-material/RemoveCircleOutline';
import DoNotDisturbOnOutlinedIcon from '@mui/icons-material/DoNotDisturbOnOutlined';
import EventBusyOutlinedIcon from '@mui/icons-material/EventBusyOutlined';
import VisibilityOffOutlinedIcon from '@mui/icons-material/VisibilityOffOutlined';
import VisibilityOutlinedIcon from '@mui/icons-material/VisibilityOutlined';
import type {
  AlumniConsentDirectoryEntry,
  AlumniConsentGrantStates,
} from '@/lib/api/alumni-consent';
import {
  AUDIENCE_LABELS,
  PURPOSE_LABELS,
  directoryHistoryLine,
  directoryStatusLabel,
  grantStatusLabel,
  type ConsentTone,
} from './alumni-consent-view-model';

const TONE_ICON: Record<ConsentTone, typeof CheckCircleOutlineIcon> = {
  granted: CheckCircleOutlineIcon,
  none: RemoveCircleOutlineIcon,
  withdrawn: DoNotDisturbOnOutlinedIcon,
  expired: EventBusyOutlinedIcon,
};

const TONE_COLOR: Record<ConsentTone, string> = {
  granted: 'success.main',
  none: 'text.secondary',
  withdrawn: 'text.secondary',
  expired: 'text.secondary',
};

export function ConsentStatusText({ text, tone }: { text: string; tone: ConsentTone }) {
  const Icon = TONE_ICON[tone];
  return (
    <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.75 }}>
      <Icon aria-hidden="true" fontSize="small" sx={{ color: TONE_COLOR[tone] }} />
      <Box component="span">{text}</Box>
    </Box>
  );
}

/** US-50.2: one row per purpose; a missing grant is "Not granted". */
export function AlumniConsentGrantsList({ states }: { states: AlumniConsentGrantStates }) {
  return (
    <List dense disablePadding aria-label="Purpose grants">
      {states.grants.map((grant) => {
        const status = grantStatusLabel(grant);
        const audience = grant.state === 'GRANTED' && grant.audience ? AUDIENCE_LABELS[grant.audience] : null;
        return (
          <ListItem
            key={grant.purpose}
            disableGutters
            data-testid={`grant-${grant.purpose}`}
            sx={{ minHeight: 48, display: 'flex', flexWrap: 'wrap', gap: 1, justifyContent: 'space-between' }}
          >
            <Typography component="span" variant="body2" sx={{ fontWeight: 500, minWidth: 120 }}>
              {PURPOSE_LABELS[grant.purpose]}
            </Typography>
            <Typography component="span" variant="body2">
              <ConsentStatusText text={status.text} tone={status.tone} />
              {audience && (
                <Box component="span" sx={{ ml: 1, color: 'text.secondary' }}>
                  ({audience})
                </Box>
              )}
            </Typography>
          </ListItem>
        );
      })}
    </List>
  );
}

/** FR-011: lifecycle state, discoverability and attributable history. */
export function AlumniDirectoryStatusBlock({
  states,
  history,
}: {
  states: AlumniConsentGrantStates;
  history: AlumniConsentDirectoryEntry[] | null;
}) {
  const label = directoryStatusLabel(states.directory);
  const Icon = label.discoverable ? VisibilityOutlinedIcon : VisibilityOffOutlinedIcon;
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }} data-testid="directory-status">
      <Typography variant="body2">
        <Box component="span" sx={{ fontWeight: 500 }}>
          State:
        </Box>{' '}
        <Box component="span" data-testid="directory-state">
          {label.text}
        </Box>
      </Typography>
      <Typography variant="body2" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.75 }}>
        <Icon aria-hidden="true" fontSize="small" />
        {label.discoverableText}
      </Typography>
      {history && history.length > 0 && (
        <Box>
          <Typography component="h4" variant="body2" sx={{ fontWeight: 500, mt: 1 }}>
            Directory history
          </Typography>
          <List dense disablePadding aria-label="Directory history">
            {[...history]
              .sort((a, b) => b.version - a.version)
              .map((entry) => (
                <ListItem key={entry.version} disableGutters sx={{ py: 0.25 }}>
                  <Typography variant="body2" color="text.secondary">
                    {directoryHistoryLine(entry)}
                  </Typography>
                </ListItem>
              ))}
          </List>
        </Box>
      )}
      {history && history.length === 0 && (
        <Typography variant="body2" color="text.secondary">
          No directory changes recorded.
        </Typography>
      )}
    </Box>
  );
}
