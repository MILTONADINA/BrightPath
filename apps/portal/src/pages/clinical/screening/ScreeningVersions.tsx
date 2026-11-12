/**
 * US-07.6 result panel: a recorded observation, its review hold and every
 * version recorded in this session. A correction appends a version; earlier
 * versions are kept and labelled, never replaced or hidden. Nothing here reads
 * as a diagnosis or an exclusion.
 */
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Box from '@mui/material/Box';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemText from '@mui/material/ListItemText';
import Typography from '@mui/material/Typography';
import {
  toHoldCode,
  type ScreeningHoldCode,
  type ScreeningResult,
} from '@/hooks/clinical/useClinicalScreening';
import { StateChip } from '../emergency/ClinicalActionNotices';

export const HOLD_COPY: Record<ScreeningHoldCode, string> = {
  UNIT_INVALID: "The unit isn't accepted by this protocol version.",
  PROTOCOL_UNKNOWN: "This protocol version isn't approved for your school.",
  CONSENT_MISSING: "Screening consent for this learner isn't on record.",
};

export const VERSION_MESSAGES = {
  heldTitle: 'Held for review',
  heldBody:
    'This observation was saved but is held for review. It is not a diagnosis and does not exclude the learner from anything.',
  unknownReason: 'Needs review (reason not recognised).',
  recordedTitle: 'Observation recorded',
  recordedBody:
    'Only authorized clinical staff can see it. A screening result is not a diagnosis and never excludes a learner automatically.',
  replayed: 'This observation was already recorded; no second record was made.',
  versionsTitle: 'Versions',
  current: 'current',
  kept: 'earlier version, kept',
  heldChip: 'Held for review',
  recordedChip: 'Recorded',
} as const;

export function holdReasonText(reason: string): string {
  const code = toHoldCode(reason);
  return code ? HOLD_COPY[code] : VERSION_MESSAGES.unknownReason;
}

function isHeld(result: ScreeningResult): boolean {
  // Anything other than an explicit "recorded" is treated as held (unknown is never clear).
  return result.review_state !== 'recorded';
}

export function ScreeningOutcome({ result }: { result: ScreeningResult }) {
  const M = VERSION_MESSAGES;
  if (isHeld(result)) {
    return (
      <Alert severity="warning" data-testid="screening-held">
        <AlertTitle>{M.heldTitle}</AlertTitle>
        <Typography component="p">{M.heldBody}</Typography>
        <Box component="ul" sx={{ marginBlock: 1, paddingInlineStart: 3 }}>
          {(result.review_reason_codes.length > 0
            ? result.review_reason_codes
            : ['']
          ).map((reason, index) => (
            <li key={`${reason}-${index}`} data-testid="screening-hold-reason">
              {holdReasonText(reason)}
            </li>
          ))}
        </Box>
        {result.replayed && <Typography component="p">{M.replayed}</Typography>}
      </Alert>
    );
  }
  return (
    <Alert severity="success" data-testid="screening-recorded">
      <AlertTitle>{M.recordedTitle}</AlertTitle>
      <Typography component="p">{M.recordedBody}</Typography>
      {result.replayed && <Typography component="p">{M.replayed}</Typography>}
    </Alert>
  );
}

/** Session list of versions for one observation group; the newest is current. */
export function ScreeningVersionList({ versions }: { versions: readonly ScreeningResult[] }) {
  const M = VERSION_MESSAGES;
  if (versions.length === 0) return null;
  const ordered = [...versions].sort((a, b) => b.version_no - a.version_no);
  const currentNo = ordered[0].version_no;
  return (
    <Box component="section" aria-labelledby="screening-versions-title" sx={{ marginBlockStart: 2 }}>
      <Typography id="screening-versions-title" variant="h6" component="h2">
        {M.versionsTitle}
      </Typography>
      <List dense data-testid="screening-versions">
        {ordered.map((v) => (
          <ListItem key={v.id} disableGutters data-testid={`screening-version-${v.version_no}`}>
            <ListItemText
              primary={`Version ${v.version_no} (${v.version_no === currentNo ? M.current : M.kept})`}
            />
            <StateChip
              label={isHeld(v) ? M.heldChip : M.recordedChip}
              tone={isHeld(v) ? 'waiting' : 'done'}
            />
          </ListItem>
        ))}
      </List>
    </Box>
  );
}
