import type { ReactElement } from 'react';
import { Alert, Box, Card, CardContent, Chip, Stack, Typography } from '@mui/material';
import BlockIcon from '@mui/icons-material/Block';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import FlagOutlinedIcon from '@mui/icons-material/FlagOutlined';
import HelpOutlineIcon from '@mui/icons-material/HelpOutline';
import HourglassEmptyIcon from '@mui/icons-material/HourglassEmpty';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import type { AlumniJobModerationResult, AlumniJobQueueItem } from '@/lib/api/alumni-jobs';
import type { AlumniJobsError } from './jobs-errors';
import { ModerationDecisionForm } from './ModerationDecisionForm';
import { ModerationReportsList } from './ModerationReportsList';
import { formatJobsDate } from './jobs-format';

/**
 * One server-loaded queue posting (spec Screen Requirements): poster
 * verification, destination validation result, audience preview, the latest
 * recorded decision with its reason, abuse reports and the decision form.
 * A moderator's own posting shows no form (self-moderation is refused).
 */

export interface ModerationQueueCardProps {
  item: AlumniJobQueueItem;
  organizationId: string;
  online: boolean;
  timeZone?: string | null;
  onDecided: (postingId: string, result: AlumniJobModerationResult) => void;
  onError: (postingId: string, error: AlumniJobsError) => void;
  onAbsent?: () => void;
}

const FINAL_STATES = new Set(['REJECTED', 'WITHDRAWN']);

function StatusLine({ icon, text }: { icon: ReactElement; text: string }) {
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
      {icon}
      <Typography variant="body2">{text}</Typography>
    </Box>
  );
}

export function moderationChip(state: string) {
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

export function audiencePreview(audience: AlumniJobQueueItem['audience']): string {
  const parts: string[] = [];
  if (audience.graduation_years.length > 0) {
    parts.push(`graduating classes ${audience.graduation_years.join(', ')}`);
  }
  if (audience.programme_count > 0) parts.push(`${audience.programme_count} programme(s)`);
  return parts.length > 0 ? `Audience: ${parts.join('; ')}.` : 'Audience: none (this posting cannot be shown).';
}

function destinationText(item: AlumniJobQueueItem): string {
  const { destination } = item;
  const host = destination.host ? ` (${destination.host})` : '';
  if (destination.result === 'VALID') return `Employer link check: passed${host}`;
  const reason = destination.reason ? `: ${destination.reason}` : '';
  return `Employer link check: refused${host}${reason}`;
}

export function ModerationQueueCard({ item, organizationId, online, timeZone, onDecided, onError, onAbsent }: ModerationQueueCardProps) {
  const ok = <CheckCircleOutlineIcon fontSize="small" aria-hidden />;
  const decided = item.latest_decision;
  return (
    <Card variant="outlined" component="article" aria-labelledby={`alumni-queue-${item.id}`}>
      <CardContent>
        <Stack spacing={1.5}>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, alignItems: 'center' }}>
            <Typography id={`alumni-queue-${item.id}`} variant="subtitle1" component="h3" sx={{ flexGrow: 1 }}>
              {item.title} at {item.company}
            </Typography>
            {moderationChip(item.moderation_state)}
          </Box>
          <Typography variant="body2" color="text.secondary">
            {item.description}
          </Typography>
          <StatusLine
            icon={item.poster_verified ? ok : <HelpOutlineIcon fontSize="small" aria-hidden />}
            text={item.poster_verified ? 'Poster: verified' : 'Poster: not verified'}
          />
          <StatusLine
            icon={item.destination.result === 'VALID' ? ok : <BlockIcon fontSize="small" aria-hidden />}
            text={destinationText(item)}
          />
          <StatusLine icon={<InfoOutlinedIcon fontSize="small" aria-hidden />} text={audiencePreview(item.audience)} />
          <StatusLine
            icon={<HourglassEmptyIcon fontSize="small" aria-hidden />}
            text={`Expires ${formatJobsDate(item.expires_at, timeZone)}`}
          />
          {decided ? (
            <StatusLine
              icon={<InfoOutlinedIcon fontSize="small" aria-hidden />}
              text={`Last decision: ${decided.decision.toLowerCase()} on ${formatJobsDate(decided.decided_at, timeZone)}. Reason: ${decided.reason}`}
            />
          ) : null}
          <ModerationReportsList
            postingId={item.id}
            organizationId={organizationId}
            reportCount={item.report_count}
            online={online}
            timeZone={timeZone}
            onAbsent={onAbsent}
          />
          {item.is_own_posting ? (
            <Alert severity="info" icon={<InfoOutlinedIcon />} role="note">
              You posted this job, so another moderator must make the decision.
            </Alert>
          ) : FINAL_STATES.has(item.moderation_state) ? null : (
            <ModerationDecisionForm
              postingId={item.id}
              postingTitle={item.title}
              expectedVersion={item.version}
              online={online}
              onDecided={(result) => onDecided(item.id, result)}
              onError={(error) => onError(item.id, error)}
            />
          )}
        </Stack>
      </CardContent>
    </Card>
  );
}
