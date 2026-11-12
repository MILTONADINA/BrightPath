/**
 * My referrals (US-10.1, teacher). The table shows the status projection only:
 * a reference, the status chip and the status time. There is no notes column,
 * no risk icon and no learner detail, because the backend returns none.
 */
import Paper from '@mui/material/Paper';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import { useMyReferrals } from '@/hooks/useCounselingCases';
import {
  CounselingEmpty,
  CounselingQueryState,
  CounselingStatusChip,
  CursorPagerControls,
  useCursorPager,
  useOnlineStatus,
} from './CounselingStates';

function formatWhen(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? iso : date.toLocaleString();
}

export default function MyReferrals() {
  const online = useOnlineStatus();
  const pager = useCursorPager();
  const query = useMyReferrals(pager.cursor);
  const items = query.data?.items ?? [];

  return (
    <Paper sx={{ p: 3 }}>
      <Typography variant="h5" component="h1" sx={{ mb: 2 }}>
        My referrals
      </Typography>
      <CounselingQueryState query={query} area="My referrals" online={online}>
        {items.length === 0 ? (
          <CounselingEmpty message="You have not made any referrals yet." />
        ) : (
          <>
            <TableContainer>
              <Table aria-label="My referrals">
                <TableHead>
                  <TableRow>
                    <TableCell>Reference</TableCell>
                    <TableCell>Status</TableCell>
                    <TableCell>Status updated</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {items.map((referral) => (
                    <TableRow key={referral.id}>
                      <TableCell>{referral.id.slice(0, 8)}</TableCell>
                      <TableCell>
                        <CounselingStatusChip status={referral.status} />
                      </TableCell>
                      <TableCell>{formatWhen(referral.status_at)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
            <CursorPagerControls
              page={pager.page}
              nextCursor={query.data?.next_cursor ?? null}
              onNext={pager.next}
              onBack={pager.back}
            />
          </>
        )}
      </CounselingQueryState>
    </Paper>
  );
}
