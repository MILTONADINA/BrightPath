/**
 * Feature 19 AC-SCREENS-ENTRY-4: the learners of the caller's granted schools,
 * each leading to that learner's invoices and payments.
 *
 * Reads only GET /finance/students/list-for-statements, one keyset page at a
 * time. The list is empty only when the read answered with no learner; a failed
 * page is shown as a failure beside whatever was already read.
 */
import { Link as RouterLink } from 'react-router-dom';
import { useInfiniteQuery } from '@tanstack/react-query';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemButton from '@mui/material/ListItemButton';
import ListItemText from '@mui/material/ListItemText';
import Typography from '@mui/material/Typography';
import {
  fetchStatementStudentPage,
  type StatementStudent,
} from '@/lib/api/financial/statement-students';
import { LoadingState } from '../adjustments/components/AdjustmentsStatus';
import { RecordReadFailure } from '../RecordReadFailure';

function LearnerList({ students }: { students: StatementStudent[] }) {
  return (
    <List aria-label="Learners">
      {students.map((student) => (
        <ListItem key={student.id} disablePadding divider>
          <ListItemButton
            component={RouterLink}
            to={`/finance/records/${student.id}`}
            state={{ learner: `${student.profiles.full_name} (${student.admission_number})` }}
            sx={{ minHeight: 48 }}
          >
            <ListItemText primary={student.profiles.full_name} secondary={student.admission_number} />
          </ListItemButton>
        </ListItem>
      ))}
    </List>
  );
}

export default function FinanceRecordsPage() {
  const query = useInfiniteQuery({
    queryKey: ['finance', 'records-learners'],
    queryFn: ({ pageParam }) => fetchStatementStudentPage(pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    retry: false,
  });
  const students = query.data?.pages.flatMap((page) => page.students);

  return (
    <Box sx={{ maxWidth: '48rem' }}>
      <Typography variant="h5" component="h1" gutterBottom>
        Finance records
      </Typography>
      <Typography sx={{ mb: 2 }}>Choose a learner to see their invoices and payments.</Typography>
      {query.isPending ? <LoadingState label="Loading learners" /> : null}
      {students && students.length > 0 ? <LearnerList students={students} /> : null}
      {students?.length === 0 && !query.hasNextPage && !query.isError ? (
        <Typography>No learners in your schools.</Typography>
      ) : null}
      {query.isError ? (
        <RecordReadFailure
          record="Learner list"
          error={query.error}
          onRetry={() => void (query.isFetchNextPageError ? query.fetchNextPage() : query.refetch())}
        />
      ) : query.hasNextPage ? (
        <Button
          variant="outlined"
          disabled={query.isFetchingNextPage}
          onClick={() => void query.fetchNextPage()}
          sx={{ minHeight: 48 }}
        >
          Load more learners
        </Button>
      ) : null}
    </Box>
  );
}
