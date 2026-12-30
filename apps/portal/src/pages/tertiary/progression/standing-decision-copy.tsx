/**
 * Plain-language copy for the standing decision form: the rule summary
 * (calculation version, support/review interval, appeal window, all from the
 * approved rule, never a default) and the notice preview wording.
 */
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { days } from './standing-decision-copy.helpers';

interface RuleSummaryProps {
  calculationVersion: string | null;
  supportDays: number | null;
  appealDays: number | null;
  kind: string;
}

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
