/**
 * My referrals (US-10.1, teacher). The table shows the status projection only:
 * a reference, the status chip and the status time. There is no notes column,
 * no risk icon and no learner detail, because the backend returns none.
 */
import { Link as RouterLink } from 'react-router-dom';
import Button from '@mui/material/Button';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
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
} from './CounselingStates';
import { TOUCH_TARGET, useCursorPager, useOnlineStatus } from './counseling-states.shared';

/** In-feature link only; no navigation menu entry exists (FR-009). */
export const REFERRAL_FORM_PATH = '/portal/counseling/referrals/new';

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
      <Stack direction="row" spacing={2} sx={{ mb: 2, alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' }}>
        <Typography variant="h5" component="h1">
          My referrals
        </Typography>
        <Button component={RouterLink} to={REFERRAL_FORM_PATH} variant="outlined" sx={TOUCH_TARGET}>
          Refer a learner
        </Button>
      </Stack>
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
