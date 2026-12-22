/** Deferred mean-score production must not look like measured zero scores. */
import { Link as RouterLink } from 'react-router-dom';
import { Alert, AlertTitle, Box, Button } from '@mui/material';
import { PageHeader } from '@/components/shared/PageHeader';

export default function MeanScoresDashboard() {
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Mean Scores Dashboard" description="Department performance analytics" />
      <Alert severity="info">
        <AlertTitle>Not available</AlertTitle>
        Department mean-score computation and assessment coverage are not available.
        No scores or coverage have been loaded. This is not a measured zero or an empty cohort.
      </Alert>
      <Button component={RouterLink} to="/hod/dashboard" sx={{ alignSelf: 'flex-start' }}>
        Back to department dashboard
      </Button>
    </Box>
  );
}
