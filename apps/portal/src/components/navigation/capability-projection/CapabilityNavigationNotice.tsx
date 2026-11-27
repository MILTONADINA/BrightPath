/**
 * Feature 41 FR-009: the explanation shown in place of navigation when the
 * projection admits nothing (loading, failed, release unavailable, stale).
 *
 * Text comes from the shared view-state presentation for the outcome
 * (outcomeFromCode); it is non-actionable for `disabled` (no retry, no path
 * to success) and never names a role or asks for one to be assigned. The
 * compact variant fits the 64 px desktop rail: an icon with a programmatic
 * label and a tooltip-style title, never a colour-only signal.
 */
import { Box, Typography } from '@mui/material';
import {
  FAIL_CLOSED_DESCRIPTION,
  VIEW_STATE_PRESENTATION,
  type UxOutcome,
} from '@/components/states/view-state';

export interface CapabilityNavigationNoticeProps {
  notice: UxOutcome | null;
  variant?: 'full' | 'compact';
}

/** When the admitted set is empty but readable, say so truthfully. */
export const NOTHING_ADMITTED_TITLE = 'No workflows are available to you here';
export const NOTHING_ADMITTED_DESCRIPTION =
  'Nothing in this release is turned on for your account at this school.';

export function noticeText(notice: UxOutcome | null): { title: string; description: string } {
  if (!notice) return { title: NOTHING_ADMITTED_TITLE, description: NOTHING_ADMITTED_DESCRIPTION };
  const presentation = VIEW_STATE_PRESENTATION[notice.state];
  const description =
    notice.safeAction === 'none_fail_closed' ? FAIL_CLOSED_DESCRIPTION : presentation.description;
  return { title: presentation.title, description };
}

export function CapabilityNavigationNotice({ notice, variant = 'full' }: CapabilityNavigationNoticeProps) {
  const { title, description } = noticeText(notice);
  const state = notice?.state ?? 'nothing_admitted';
  const Icon = notice ? VIEW_STATE_PRESENTATION[notice.state].icon : VIEW_STATE_PRESENTATION.empty.icon;

  if (variant === 'compact') {
    return (
      <Box
        data-testid="capability-navigation-notice"
        data-state={state}
        role="note"
        aria-label={`${title}. ${description}`}
        title={`${title}. ${description}`}
        sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minWidth: 48, minHeight: 48, px: 1, py: 2 }}
      >
        <Icon aria-hidden sx={{ height: 28, width: 28, color: 'text.secondary' }} />
      </Box>
    );
  }

  return (
    <Box
      data-testid="capability-navigation-notice"
      data-state={state}
      role="note"
      sx={{ display: 'flex', gap: 1.5, alignItems: 'flex-start', px: 1.5, py: 2 }}
    >
      <Icon aria-hidden sx={{ height: 24, width: 24, color: 'text.secondary', flexShrink: 0 }} />
      <Box>
        <Typography component="p" variant="body2" sx={{ fontWeight: 600, mb: 0.5 }}>
          {title}
        </Typography>
        <Typography component="p" variant="caption" color="text.secondary">
          {description}
        </Typography>
      </Box>
    </Box>
  );
}
