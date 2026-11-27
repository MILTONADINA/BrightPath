/**
 * Learner/instructor competency Progress view (feature 91, Screen
 * Requirements item 3; FR-011, US-91.6). States: loading skeleton; empty
 * ("No competencies defined for this programme", no percentage); error with
 * retry; denied; offline (online-only, no saved copy shown).
 */
import { useEffect, useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import {
  CompetencyProgressShapeError,
  useCompetencyProgress,
  type CompetencyProgressScope,
} from '@/hooks/useTvet/competencyProgress';
import { describeCompetencyRefusal, useCompetencyOnline } from '../competency-attempts/competency-copy';
import { ProgressDenominatorHeader } from './ProgressDenominatorHeader';
import { ProgressStateBar } from './ProgressStateBar';
import { ProgressUnitsTable } from './ProgressUnitsTable';
import { EMPTY_PROGRAMME_COPY, PROGRESS_OFFLINE_COPY } from './progress-copy';

export function CompetencyProgressView({ scope }: { scope: CompetencyProgressScope }) {
  const online = useCompetencyOnline();
  const [page, setPage] = useState(1);
  useEffect(() => setPage(1), [scope.organizationId, scope.studentId, scope.programId]);
  const query = useCompetencyProgress(scope, page);

  if (!online) return <Alert severity="warning">{PROGRESS_OFFLINE_COPY}</Alert>;

  if (query.isPending) {
    return (
      <Stack spacing={1} aria-busy="true" aria-label="Loading competency progress">
        <Skeleton variant="text" width="60%" height={32} />
        <Skeleton variant="rounded" height={16} />
        <Skeleton variant="rounded" height={160} />
      </Stack>
    );
  }

  if (query.isError) {
    const malformed = query.error instanceof CompetencyProgressShapeError;
    const refusal = describeCompetencyRefusal(query.error);
    if (!malformed && refusal.kind === 'denied') {
      return (
        <Alert severity="error" data-testid="progress-denied">
          {refusal.message}
        </Alert>
      );
    }
    return (
      <Alert
        severity="warning"
        data-testid="progress-error"
        action={
          <Button color="inherit" onClick={() => void query.refetch()}>
            Retry
          </Button>
        }
      >
        Competency progress could not be loaded. No counts are shown until it loads.
      </Alert>
    );
  }

  const progress = query.data;
  if (progress.denominator === 0) {
    return (
      <Card variant="outlined">
        <CardContent>
          <Typography variant="h6" component="h2">{EMPTY_PROGRAMME_COPY}</Typography>
          <Typography variant="body2" color="text.secondary">
            Denominator 0. No percentage is shown.
          </Typography>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card variant="outlined" component="section" aria-labelledby="competency-progress-heading">
      <CardContent>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          <ProgressDenominatorHeader progress={progress} />
          <ProgressStateBar progress={progress} />
          <ProgressUnitsTable progress={progress} onPageChange={setPage} />
        </Box>
      </CardContent>
    </Card>
  );
}
