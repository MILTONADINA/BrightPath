/**
 * Received disclosures (US-10.4, recipient projection). Only APPROVED
 * disclosures addressed to the caller appear, with their recorded reason,
 * recipient, lawful basis, fields and decision time. A pending or rejected
 * disclosure adds nothing, so a rejected request leaves this list unchanged.
 */
import Paper from '@mui/material/Paper';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import { useReceivedDisclosures } from '@/hooks/useCounselingCases';
import { CounselingEmpty, CounselingQueryState, CursorPagerControls } from './CounselingStates';
import { useCursorPager, useOnlineStatus } from './counseling-states.shared';

export default function ReceivedDisclosures() {
  const online = useOnlineStatus();
  const pager = useCursorPager();
  const query = useReceivedDisclosures(pager.cursor);
  const items = query.data?.items ?? [];

  return (
    <Paper sx={{ p: 3 }}>
      <Typography variant="h5" component="h1" sx={{ mb: 2 }}>
        Disclosures received
      </Typography>
      <CounselingQueryState query={query} area="Received disclosures" online={online}>
        {items.length === 0 ? (
          <CounselingEmpty message="No disclosures have been approved for you." />
        ) : (
          <>
            <TableContainer>
              <Table aria-label="Disclosures received">
                <TableHead>
                  <TableRow>
                    <TableCell>Reason</TableCell>
                    <TableCell>Recipient</TableCell>
                    <TableCell>Lawful basis</TableCell>
                    <TableCell>Fields</TableCell>
                    <TableCell>Decided</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {items.map((row) => (
                    <TableRow key={row.id}>
                      <TableCell>{row.reason}</TableCell>
                      <TableCell>{row.recipient}</TableCell>
                      <TableCell>{row.lawful_basis_code}</TableCell>
                      <TableCell>{row.fields.join(', ')}</TableCell>
                      <TableCell>{new Date(row.decided_at).toLocaleString()}</TableCell>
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
