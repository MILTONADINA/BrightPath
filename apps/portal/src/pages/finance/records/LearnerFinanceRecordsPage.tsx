/**
 * Feature 19 AC-SCREENS-ENTRY-5: one learner's invoices and payments, each row
 * leading to its staff screen.
 *
 * Reads only GET /finance/students/{studentId}/statement. A read that fails
 * shows no row and does not say there are none.
 */
import { useLocation, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { fetchStudentStatement } from '@/lib/api/financial/student-statement';
import { LoadingState } from '../adjustments/components/AdjustmentsStatus';
import { RecordReadFailure } from '../RecordReadFailure';
import { InvoiceRows, PaymentRows } from './LearnerRecordTables';

/** The learner's name as the list passed it; absent on a direct visit. */
function learnerLabel(state: unknown): string | null {
  if (typeof state !== 'object' || state === null || !('learner' in state)) return null;
  return typeof state.learner === 'string' ? state.learner : null;
}

export default function LearnerFinanceRecordsPage() {
  const { studentId = '' } = useParams();
  const learner = learnerLabel(useLocation().state);
  const query = useQuery({
    queryKey: ['finance', 'learner-records', studentId],
    queryFn: () => fetchStudentStatement(studentId),
    enabled: studentId !== '',
    retry: false,
  });

  return (
    <Box sx={{ maxWidth: '64rem' }}>
      <Typography variant="h5" component="h1" gutterBottom>
        Learner finance records
      </Typography>
      {learner ? <Typography sx={{ mb: 2 }}>{learner}</Typography> : null}
      {query.isPending || query.isFetching ? (
        <LoadingState label="Loading records" />
      ) : query.isError ? (
        <RecordReadFailure record="Learner" error={query.error} onRetry={() => void query.refetch()} />
      ) : (
        <>
          <InvoiceRows invoices={query.data.invoices} />
          <PaymentRows payments={query.data.payments} />
        </>
      )}
    </Box>
  );
}
