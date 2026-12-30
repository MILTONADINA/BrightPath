/**
 * Mean Scores Dashboard
 *
 * PG-90-2: mean-score aggregation is not published, and whether it is built,
 * reused or retired is an owner decision. Deferred production must not look like
 * measured zero scores: the page says so, asks for nothing and leads back to the
 * department dashboard.
 */
import { Link as RouterLink } from 'react-router-dom';
import { Alert, AlertTitle, Box, Button } from '@mui/material';
import { PageHeader } from '@/components/shared/PageHeader';

export default function MeanScoresDashboard() {
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Mean Scores Dashboard" description="Department and class mean scores" />
      <Alert severity="info">
        <AlertTitle>Not available</AlertTitle>
        Mean scores are not available. This system does not compute or show department or
        class mean scores, or the assessment coverage that accompanies them. No scores or
        coverage have been loaded. This is not a measured zero or an empty cohort.
      </Alert>
      <Button component={RouterLink} to="/hod/dashboard" sx={{ alignSelf: 'flex-start' }}>
        Back to department dashboard
      </Button>
    </Box>
  );
}
