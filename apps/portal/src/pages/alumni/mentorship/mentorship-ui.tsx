// Shared presentation for the feature 45 mentorship staff screens.
// MUI v7 with sx only; status is always text; targets are at least 48 px.

import { Alert, Chip, Stack, Typography } from '@mui/material';
import type { MentorshipProposalFactors } from '@/lib/api/alumni-mentorship';
import { MENTORSHIP_ERROR_TEXT, type MentorshipError } from './mentorship-errors';

/** WCAG 2.2 AA target size used across these screens (48 x 48 px). */

const DAY_MS = 86_400_000;

function proposalAgeDays(createdAt: string, now: Date): number | null {
  const t = Date.parse(createdAt);
  if (Number.isNaN(t)) return null;
  return Math.max(0, Math.floor((now.getTime() - t) / DAY_MS));
}

function proposalAgeText(createdAt: string, now: Date): string {
  const days = proposalAgeDays(createdAt, now);
  if (days === null) return 'Waiting time not available';
  if (days === 0) return 'Waiting less than a day';
  return days === 1 ? 'Waiting 1 day' : `Waiting ${days} days`;
}

/** Age-of-proposal badge. Neutral: the spec sets no escalation threshold. */
export function ProposalAgeBadge({ createdAt, now }: { createdAt: string; now: Date }) {
  return <Chip size="medium" variant="outlined" label={proposalAgeText(createdAt, now)} />;
}

function matchText(name: string, value: string | undefined): string {
  if (value === 'MATCH') return `${name}: matches`;
  if (value === 'NO_MATCH') return `${name}: does not match`;
  return `${name}: not available`;
}

/** Plain-language explainable factors. Never a score, rank or percentage. */
function factorLines(f: MentorshipProposalFactors): string[] {
  const availability =
    f.availability === 'STATED'
      ? 'Availability: stated by the mentor'
      : f.availability === 'NOT_STATED'
        ? 'Availability: not stated by the mentor'
        : 'Availability: not available';
  return [matchText('Programme', f.programme), matchText('Industry', f.industry), availability];
}

export function FactorList({ factors }: { factors: MentorshipProposalFactors }) {
  return (
    <Stack component="ul" spacing={0.5} sx={{ m: 0, pl: 3 }} aria-label="Why this pair was proposed">
      {factorLines(factors).map((line) => (
        <Typography component="li" variant="body2" key={line}>
          {line}
        </Typography>
      ))}
    </Stack>
  );
}

export function MentorshipErrorAlert({ error }: { error: MentorshipError }) {
  const severity = error.kind === 'stale-version' || error.kind === 'network' ? 'warning' : 'error';
  return (
    <Alert severity={severity} role="alert" data-error-kind={error.kind}>
      {MENTORSHIP_ERROR_TEXT[error.kind]}
    </Alert>
  );
}

export function OfflineNotice({ what }: { what: string }) {
  return (
    <Alert severity="info" role="status" data-testid="mentorship-offline">
      {what} needs a connection. You are offline, and nothing is saved on this device. Reconnect
      to continue.
    </Alert>
  );
}

export function ReleaseDisabledNotice() {
  return (
    <Alert severity="info" role="status" data-testid="mentorship-release-disabled">
      {MENTORSHIP_ERROR_TEXT['release-disabled']}
    </Alert>
  );
}
