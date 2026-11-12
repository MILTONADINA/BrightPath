/**
 * Plain-language copy for the standing decision form: the rule summary
 * (calculation version, support/review interval, appeal window, all from the
 * approved rule, never a default) and the notice preview wording.
 */
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';

interface RuleSummaryProps {
  calculationVersion: string | null;
  supportDays: number | null;
  appealDays: number | null;
  kind: string;
}

const days = (n: number) => `${n} day${n === 1 ? '' : 's'}`;

export function StandingRuleSummary({
  calculationVersion,
  supportDays,
  appealDays,
  kind,
}: RuleSummaryProps) {
  const known = calculationVersion !== null || supportDays !== null || appealDays !== null;
  return (
    <Box
      component="section"
      aria-label="What the selected rule sets"
      sx={{ p: 1.5, border: 1, borderColor: 'divider', borderRadius: 1 }}
    >
      <Typography variant="subtitle2" component="h3">
        Set by the approved rule
      </Typography>
      {known ? (
        <Box component="dl" sx={{ m: 0 }}>
          <Typography component="dt" variant="body2" sx={{ fontWeight: 600 }}>
            Calculation version
          </Typography>
          <Typography component="dd" variant="body2" sx={{ m: 0, mb: 0.5 }}>
            {calculationVersion ?? 'Not stated'}
          </Typography>
          <Typography component="dt" variant="body2" sx={{ fontWeight: 600 }}>
            Support and review interval
          </Typography>
          <Typography component="dd" variant="body2" sx={{ m: 0, mb: 0.5 }}>
            {kind === 'PROBATION' && supportDays !== null
              ? `${days(supportDays)} from the decision date (school calendar)`
              : 'Applies to probation decisions only'}
          </Typography>
          <Typography component="dt" variant="body2" sx={{ fontWeight: 600 }}>
            Appeal window
          </Typography>
          <Typography component="dd" variant="body2" sx={{ m: 0 }}>
            {appealDays !== null ? `${days(appealDays)} from the decision` : 'Not stated'}
          </Typography>
        </Box>
      ) : (
        <Typography variant="body2" color="text.secondary">
          The support and review interval, appeal window and calculation version come from the
          rule version you enter. The backend applies them when the decision is recorded.
        </Typography>
      )}
    </Box>
  );
}

const KIND_SENTENCE: Record<string, string> = {
  STANDING: 'A decision about your academic standing has been recorded',
  PROBATION:
    'You have been placed on academic probation. You will be offered support during the review period',
  DISCONTINUATION: 'A decision to discontinue your studies on this programme has been recorded',
};

export function standingNoticeLines(
  kind: string,
  outcome: string,
  reason: string,
  appealDays: number | null,
): string[] {
  const lines = [`${KIND_SENTENCE[kind] ?? 'A progression decision has been recorded'} (outcome: ${outcome}).`];
  if (reason) lines.push(`Reason: ${reason}`);
  lines.push(
    appealDays !== null
      ? `You may appeal within ${days(appealDays)} of this notice.`
      : 'You may appeal within the appeal window set by the school rule.',
  );
  return lines;
}
