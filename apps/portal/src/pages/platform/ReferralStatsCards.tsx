/**
 * Referral Program summary cards
 * Extracted from ReferralProgramManager.tsx (300-line portal cap).
 */

import ShareIcon from "@mui/icons-material/Share";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import PeopleIcon from "@mui/icons-material/People";
import Box from "@mui/material/Box";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { ReferralStats } from "./referralStats";
import { formatKes } from "./referralPayout";

const headerSx = {
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: 0,
  pb: 1,
} as const;

const titleSx = { fontSize: '0.875rem', fontWeight: 500 } as const;
const valueSx = { fontSize: '1.5rem', fontWeight: 700 } as const;
const captionSx = { fontSize: '0.75rem', color: 'text.secondary' } as const;

export function ReferralStatsCards({ stats }: { stats: ReferralStats }) {
  return (
    <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' }, display: 'grid', gap: 2 }}>
      <Card>
        <CardHeader sx={headerSx}>
          <CardTitle sx={titleSx}>Partners</CardTitle>
          <PeopleIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
        </CardHeader>
        <CardContent>
          <Box sx={valueSx}>{stats.activePartners}/{stats.totalPartners}</Box>
          <Box component="p" sx={captionSx}>Active</Box>
        </CardContent>
      </Card>
      <Card>
        <CardHeader sx={headerSx}>
          <CardTitle sx={titleSx}>Referrals</CardTitle>
          <ShareIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
        </CardHeader>
        <CardContent>
          <Box sx={valueSx}>{stats.totalReferrals}</Box>
          <Box component="p" sx={captionSx}>{stats.pendingReferrals} pending</Box>
        </CardContent>
      </Card>
      {/* Earned is a LIABILITY. It is not money that has left the business, so
          it never carries a "paid" label — settled transfers are shown beneath. */}
      <Card>
        <CardHeader sx={headerSx}>
          <CardTitle sx={titleSx}>Total Earned</CardTitle>
          <AttachMoneyIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
        </CardHeader>
        <CardContent>
          <Box sx={valueSx}>{formatKes(stats.totalEarned)}</Box>
          <Box component="p" sx={captionSx}>{formatKes(stats.totalPaid)} paid out</Box>
        </CardContent>
      </Card>
      <Card>
        <CardHeader sx={headerSx}>
          <CardTitle sx={titleSx}>Pending Payouts</CardTitle>
          <AttachMoneyIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
        </CardHeader>
        <CardContent>
          <Box sx={{ ...valueSx, color: 'warning.main' }}>{formatKes(stats.pendingPayouts)}</Box>
        </CardContent>
      </Card>
    </Box>
  );
}
