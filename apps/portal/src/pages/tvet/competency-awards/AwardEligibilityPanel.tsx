/**
 * Award eligibility (FR-012, US-91.7). A read that never issues anything:
 * with no award rule in force the answer is "No award rule in force"; with a
 * rule it names the exact rule version and the unmet competencies. Eligible
 * does not mean awarded: only a recorded human decision awards (FR-013).
 */
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Skeleton from '@mui/material/Skeleton';
import Typography from '@mui/material/Typography';
import type { CompetencyAwardEligibility } from '../competency-attempts/competency-contract';
import { describeCompetencyRefusal, shortRef } from '../competency-attempts/competency-copy';

export interface AwardEligibilityPanelProps {
  isPending: boolean;
  error: unknown;
  eligibility: CompetencyAwardEligibility | undefined;
  onRetry: () => void;
}

export function eligibilityHeadline(eligibility: CompetencyAwardEligibility): string {
  if (eligibility.result === 'no_rule') return 'No award rule in force';
  const rule = shortRef(eligibility.ruleVersionId);
  return eligibility.result === 'eligible'
    ? `Eligible under rule ${rule}`
    : `Not yet eligible under rule ${rule}`;
}

export function AwardEligibilityPanel({ isPending, error, eligibility, onRetry }: AwardEligibilityPanelProps) {
  if (isPending) return <Skeleton variant="rounded" height={96} aria-label="Loading eligibility" />;
  if (error) {
    const refusal = describeCompetencyRefusal(error);
    if (refusal.kind === 'denied') return <Alert severity="error">{refusal.message}</Alert>;
    return (
      <Alert severity="warning" action={<Button onClick={onRetry}>Retry</Button>}>
        Eligibility could not be loaded.
      </Alert>
    );
  }
  if (!eligibility) return null;
  return (
    <Box component="section" aria-labelledby="eligibility-heading" aria-live="polite">
      <Typography id="eligibility-heading" variant="h6" component="h2">
        {eligibilityHeadline(eligibility)}
      </Typography>
      {eligibility.result === 'no_rule' ? (
        <Typography variant="body2" color="text.secondary">
          No award or certificate is issued automatically, even when every competency is complete.
        </Typography>
      ) : (
        <>
          <Typography variant="body2">
            {eligibility.requiredUnitKeys.length} competencies required by the rule;{' '}
            {eligibility.requiredUnitKeys.length - eligibility.unmetUnitKeys.length} established.
          </Typography>
          {eligibility.unmetUnitKeys.length > 0 && (
            <Typography variant="body2">Not yet established: {eligibility.unmetUnitKeys.join(', ')}</Typography>
          )}
          <Typography variant="body2" color="text.secondary">
            {eligibility.result === 'eligible'
              ? 'Eligible is not awarded. An award needs a recorded decision by the award authority.'
              : 'Not yet established can mean not yet assessed, pending, invalidated or not yet competent; see the progress page for each state.'}
          </Typography>
        </>
      )}
    </Box>
  );
}
