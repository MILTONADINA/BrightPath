// Presentation for the feature 45 programme report (FR-007, US-45.5).
// MUI v7 with sx only; status is always text, never colour alone.
//
// Rule this file enforces: a measure that is NOT_COLLECTED (no current
// inventory covers it) or SUPPRESSED shows text only. No 0, no percentage and
// no success figure is ever rendered for it. A COLLECTED measure shows the
// server's exact observed / denominator / nonresponse / completeness figures.

import { Box, Card, CardContent, Stack, Typography } from '@mui/material';
import type { ProgrammeMeasure, ProgrammeMeasureKind } from '@/lib/api/alumni-programme-report';
import {
  classifyMentorshipError,
  MENTORSHIP_ERROR_TEXT,
  type MentorshipError,
} from '../mentorship/mentorship-errors';

export const MEASURE_LABEL: Record<ProgrammeMeasureKind, string> = {
  CONNECTION: 'Connections',
  MEETING: 'Meeting frequency',
  FEEDBACK: 'Learner feedback',
  OUTCOME: 'Authorised outcome measures',
};

export const NOT_COLLECTED_TEXT = 'Not collected';

/** Exact completeness as returned (0..1) rendered without rounding up. */
export function completenessText(observed: number, denominator: number, completeness: number): string {
  const pct = Math.floor(completeness * 1000) / 10;
  return `${observed} of ${denominator} (${pct.toFixed(1)}%)`;
}

export function MeasureCard({ measure }: { measure: ProgrammeMeasure }) {
  const label = MEASURE_LABEL[measure.kind];
  const titleId = `measure-${measure.kind}`;
  return (
    <Card
      variant="outlined"
      component="section"
      aria-labelledby={titleId}
      data-testid={`measure-${measure.kind}`}
      data-status={measure.status}
    >
      <CardContent>
        <Typography id={titleId} component="h3" variant="subtitle1" sx={{ fontWeight: 600 }}>
          {label}
        </Typography>
        <MeasureBody measure={measure} />
      </CardContent>
    </Card>
  );
}

function MeasureBody({ measure }: { measure: ProgrammeMeasure }) {
  if (measure.status === 'NOT_COLLECTED') {
    return (
      <Stack spacing={0.5} sx={{ mt: 1 }}>
        <Typography variant="h6" component="p" data-testid="measure-status">
          {NOT_COLLECTED_TEXT}
        </Typography>
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>
          No current approved event inventory covers this measure, so nothing is collected or
          reported for it. A missing observation is never counted as a successful mentorship.
        </Typography>
      </Stack>
    );
  }
  if (measure.status === 'SUPPRESSED') {
    return (
      <Stack spacing={0.5} sx={{ mt: 1 }}>
        <Typography variant="h6" component="p" data-testid="measure-status">
          Not shown
        </Typography>
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>
          Too few recorded events to show this measure without identifying participants.
        </Typography>
      </Stack>
    );
  }
  return (
    <Box component="dl" sx={{ mt: 1, mb: 0, display: 'grid', gridTemplateColumns: 'auto 1fr', columnGap: 2, rowGap: 0.5 }}>
      <Typography component="dt" variant="body2" sx={{ fontWeight: 600 }}>
        Status
      </Typography>
      <Typography component="dd" variant="body2" sx={{ m: 0 }} data-testid="measure-status">
        Collected under the current inventory
      </Typography>
      <Typography component="dt" variant="body2" sx={{ fontWeight: 600 }}>
        Denominator
      </Typography>
      <Typography component="dd" variant="body2" sx={{ m: 0 }} data-testid="measure-denominator">
        {measure.denominator} recorded events
      </Typography>
      <Typography component="dt" variant="body2" sx={{ fontWeight: 600 }}>
        Observed
      </Typography>
      <Typography component="dd" variant="body2" sx={{ m: 0 }} data-testid="measure-observed">
        {measure.observed} events
      </Typography>
      <Typography component="dt" variant="body2" sx={{ fontWeight: 600 }}>
        Nonresponse
      </Typography>
      <Typography component="dd" variant="body2" sx={{ m: 0 }} data-testid="measure-missing">
        {measure.missing} events not observed (kept as missing, never counted as success)
      </Typography>
      <Typography component="dt" variant="body2" sx={{ fontWeight: 600 }}>
        Source completeness
      </Typography>
      <Typography component="dd" variant="body2" sx={{ m: 0 }} data-testid="measure-completeness">
        {completenessText(measure.observed, measure.denominator, measure.completeness)}
      </Typography>
    </Box>
  );
}

// ---- Error discrimination (by code, never by status alone) ----

export type ReportErrorKind = MentorshipError['kind'] | 'inventory-not-active';
export interface ReportError {
  kind: ReportErrorKind;
  code: string | null;
}

export function classifyReportError(e: unknown): ReportError {
  const base = classifyMentorshipError(e);
  if (base.code === 'MENTORSHIP.INVENTORY_NOT_ACTIVE') return { kind: 'inventory-not-active', code: base.code };
  return base;
}

export const REPORT_ERROR_TEXT: Record<ReportErrorKind, string> = {
  ...MENTORSHIP_ERROR_TEXT,
  'not-found': 'This inventory was not found, or you are not allowed to act on it.',
  capability: 'You do not have permission for this programme report action.',
  'inventory-not-active': 'This inventory is not active, so this action is not available.',
};

/** True when the error means the caller may not use this screen or action. */
export function isDenied(e: ReportError | null): boolean {
  return !!e && (e.kind === 'capability' || e.kind === 'release-disabled');
}
