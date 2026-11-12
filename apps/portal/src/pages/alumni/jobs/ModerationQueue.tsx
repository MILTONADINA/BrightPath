import { useState, type ReactElement } from 'react';
import { Alert, Box, Card, CardContent, Chip, Stack, Typography } from '@mui/material';
import BlockIcon from '@mui/icons-material/Block';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import FlagOutlinedIcon from '@mui/icons-material/FlagOutlined';
import HelpOutlineIcon from '@mui/icons-material/HelpOutline';
import HourglassEmptyIcon from '@mui/icons-material/HourglassEmpty';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import type { AlumniJobModerationResult, AlumniJobStaffRow } from '@/lib/api/alumni-jobs';
import type { AlumniJobsError } from './jobs-errors';
import type { DraftAudience } from './DraftPostingForm';
import { JobsStateView } from './JobsStateView';
import { ModerationDecisionForm } from './ModerationDecisionForm';
import { formatJobsDate } from './jobs-format';

/**
 * Jobs moderation queue (spec Screen Requirements): poster verification,
 * destination validation result, audience preview, decision with reason and
 * abuse reports, with distinct empty / denied (absent) / offline / conflict
 * states.
 *
 * The backend exposes no staff queue read and no report read yet (open
 * question recorded in the p5-stage wiring notes), so the queue holds only
 * postings whose staff projection this session received from POST
 * /alumni/jobs. Nothing here invents a route or a field the server did not
 * return.
 */

export interface ModerationQueueEntry {
  row: AlumniJobStaffRow;
  /** Audience as submitted with the draft; null when not known on this device. */
  audience: DraftAudience | null;
  /** True only when the server accepted the draft (it refuses unverified posters). */
  posterVerified: boolean | null;
}

interface Props {
  entries: ModerationQueueEntry[];
  online: boolean;
  timeZone?: string | null;
  onDecided: (postingId: string, result: AlumniJobModerationResult) => void;
  onAbsent?: () => void;
}

function StatusLine({ icon, text }: { icon: ReactElement; text: string }) {
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
      {icon}
      <Typography variant="body2">{text}</Typography>
    </Box>
  );
}

function moderationChip(state: string) {
  switch (state) {
    case 'APPROVED':
      return <Chip icon={<CheckCircleOutlineIcon />} label="Approved" variant="outlined" />;
    case 'REJECTED':
      return <Chip icon={<BlockIcon />} label="Rejected" variant="outlined" />;
    case 'WITHDRAWN':
      return <Chip icon={<BlockIcon />} label="Withdrawn" variant="outlined" />;
    case 'FLAGGED':
      return <Chip icon={<FlagOutlinedIcon />} label="Flagged for review" variant="outlined" />;
    default:
      return <Chip icon={<HourglassEmptyIcon />} label="Waiting for a decision" variant="outlined" />;
  }
}

function audiencePreview(audience: DraftAudience | null): string {
  if (!audience) return 'Audience: not available on this device.';
  const parts: string[] = [];
  if (audience.graduation_years.length > 0) {
    parts.push(`graduating classes ${audience.graduation_years.join(', ')}`);
  }
  if (audience.programme_ids.length > 0) parts.push(`${audience.programme_ids.length} programme(s)`);
  return parts.length > 0 ? `Audience: ${parts.join('; ')}.` : 'Audience: none (the server refuses this).';
}

function QueueCard({ entry, online, timeZone, onDecided, onAbsent }: { entry: ModerationQueueEntry } & Omit<Props, 'entries'>) {
  const { row } = entry;
  const [conflict, setConflict] = useState(false);
  const [absent, setAbsent] = useState(false);
  if (absent) return null;

  const onError = (error: AlumniJobsError) => {
    if (error.kind === 'absent') {
      setAbsent(true);
      onAbsent?.();
    }
    if (error.kind === 'conflict') setConflict(true);
  };

  return (
    <Card variant="outlined" component="article" aria-labelledby={`alumni-queue-${row.id}`}>
      <CardContent>
        <Stack spacing={1.5}>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, alignItems: 'center' }}>
            <Typography id={`alumni-queue-${row.id}`} variant="subtitle1" component="h3" sx={{ flexGrow: 1 }}>
              {row.title} at {row.company}
            </Typography>
            {moderationChip(row.moderation_state)}
          </Box>
          <StatusLine
            icon={entry.posterVerified ? <CheckCircleOutlineIcon fontSize="small" aria-hidden /> : <HelpOutlineIcon fontSize="small" aria-hidden />}
            text={entry.posterVerified ? 'Poster: verified' : 'Poster verification: not known on this device'}
          />
          <StatusLine
            icon={row.destination_result === 'VALID' ? <CheckCircleOutlineIcon fontSize="small" aria-hidden /> : <BlockIcon fontSize="small" aria-hidden />}
            text={row.destination_result === 'VALID' ? 'Employer link check: passed' : 'Employer link check: refused'}
          />
          <StatusLine icon={<InfoOutlinedIcon fontSize="small" aria-hidden />} text={audiencePreview(entry.audience)} />
          <StatusLine icon={<HourglassEmptyIcon fontSize="small" aria-hidden />} text={`Expires ${formatJobsDate(row.expires_at, timeZone)}`} />
          <StatusLine
            icon={<FlagOutlinedIcon fontSize="small" aria-hidden />}
            text="Abuse reports: they cannot be listed here yet."
          />
          {conflict ? (
            <JobsStateView
              state={{
                kind: 'conflict',
                message:
                  'Someone changed this posting since you opened it, so your decision was not saved. Its latest version cannot be loaded here yet.',
              }}
            />
          ) : (
            <ModerationDecisionForm
              postingId={row.id}
              postingTitle={row.title}
              expectedVersion={row.version}
              online={online}
              onDecided={(result) => onDecided(row.id, result)}
              onError={onError}
            />
          )}
        </Stack>
      </CardContent>
    </Card>
  );
}

export function ModerationQueue({ entries, online, timeZone, onDecided, onAbsent }: Props) {
  return (
    <Box component="section" aria-labelledby="alumni-jobs-queue-heading">
      <Typography id="alumni-jobs-queue-heading" variant="h6" component="h2" gutterBottom>
        Jobs moderation queue
      </Typography>
      <Alert severity="info" icon={<InfoOutlinedIcon />} role="note" sx={{ mb: 2 }}>
        Only postings drafted in this session appear here until the full queue can be loaded. A
        poster cannot decide on their own posting.
      </Alert>
      {!online ? <JobsStateView state={{ kind: 'offline' }} /> : null}
      {entries.length === 0 ? (
        <JobsStateView state={{ kind: 'empty', message: 'No postings are waiting for a decision.' }} />
      ) : (
        <Stack spacing={2} sx={{ mt: 1 }}>
          {entries.map((entry) => (
            <QueueCard key={entry.row.id} entry={entry} online={online} timeZone={timeZone} onDecided={onDecided} onAbsent={onAbsent} />
          ))}
        </Stack>
      )}
    </Box>
  );
}
