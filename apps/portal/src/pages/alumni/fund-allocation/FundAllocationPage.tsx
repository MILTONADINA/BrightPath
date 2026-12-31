/**
 * Feature 48 SL-7: the restricted fund allocation on its own page, so a holder of
 * finance.fund.allocate has a way in while /alumni/donations is off the release
 * list. A release build serves neither.
 */
import Box from '@mui/material/Box';
import { PageHeader } from '@/components/shared/PageHeader';
import AllocateFundEntry from './AllocateFundEntry';

export default function FundAllocationPage() {
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Fund Allocation" description="Allocate settled donations to a restricted fund" />
      <AllocateFundEntry />
    </Box>
  );
}
