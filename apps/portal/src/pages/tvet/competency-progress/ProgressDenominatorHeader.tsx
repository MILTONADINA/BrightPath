/**
 * Denominator header (FR-011): the exact denominator and the rule versions
 * from the response, the percentage only when the backend states one, and the
 * formula exactly as the backend states it.
 */
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import type { CompetencyProgress } from '@/hooks/useTvet/competencyProgress';
import { PROGRESS_NOT_FAILURE_COPY, denominatorHeadline } from './progress-copy';

export function ProgressDenominatorHeader({ progress }: { progress: CompetencyProgress }) {
  return (
    <Box component="header" sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
      <Typography id="competency-progress-heading" variant="h6" component="h2" sx={{ wordBreak: 'break-all' }}>
        {denominatorHeadline(progress.denominator, progress.ruleVersionIds)}
      </Typography>
      {progress.percentage !== null && (
        <Typography variant="body1" data-testid="progress-percentage">
          {progress.percentage}% competent ({progress.counts.competent} of {progress.denominator})
        </Typography>
      )}
      <Typography variant="body2" color="text.secondary" data-testid="progress-formula">
        Formula: {progress.formula}
      </Typography>
      <Typography variant="body2" color="text.secondary">
        {PROGRESS_NOT_FAILURE_COPY}
      </Typography>
      {progress.snapshotAt && (
        <Typography variant="caption" color="text.secondary">
          As of {new Date(progress.snapshotAt).toLocaleString()}
        </Typography>
      )}
    </Box>
  );
}
