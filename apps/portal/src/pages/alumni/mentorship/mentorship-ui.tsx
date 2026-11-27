// Shared presentation for the feature 45 mentorship staff screens.
// MUI v7 with sx only; status is always text; targets are at least 48 px.

import { useCallback, useRef, type RefObject } from 'react';
import { Alert, Chip, Stack, Typography } from '@mui/material';
import type { MentorshipProposalFactors } from '@/lib/api/alumni-mentorship';
import { MENTORSHIP_ERROR_TEXT, type MentorshipError } from './mentorship-errors';

/** WCAG 2.2 AA target size used across these screens (48 x 48 px). */
export const TARGET_SX = { minHeight: 48, minWidth: 48 } as const;
/** Radio/checkbox controls padded to a 48 px hit area. */
export const CONTROL_SX = { '& .MuiRadio-root, & .MuiCheckbox-root': { p: 1.5 } } as const;

const DAY_MS = 86_400_000;

export function proposalAgeDays(createdAt: string, now: Date): number | null {
  const t = Date.parse(createdAt);
  if (Number.isNaN(t)) return null;
  return Math.max(0, Math.floor((now.getTime() - t) / DAY_MS));
}

export function proposalAgeText(createdAt: string, now: Date): string {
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
export function factorLines(f: MentorshipProposalFactors): string[] {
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

/**
 * Focus restoration after a dialog closes: back to the control that opened
 * it, or to a fallback (usually the page heading) when that control is gone.
 */
export function useFocusReturn(fallback: RefObject<HTMLElement | null>) {
  const trigger = useRef<HTMLElement | null>(null);
  const remember = useCallback(() => {
    trigger.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  }, []);
  const restore = useCallback(() => {
    window.setTimeout(() => {
      const t = trigger.current;
      if (t && t.isConnected && !t.hasAttribute('disabled')) t.focus();
      else fallback.current?.focus();
    }, 0);
  }, [fallback]);
  return { remember, restore };
}

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return 'not available';
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return 'not available';
  return new Date(t).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });
}

export function isUuid(v: string | undefined): v is string {
  return !!v && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
}
