/**
 * Referral Partners Table
 * Displays the list of referral partners with payout actions
 */

import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import Box from "@mui/material/Box";
import { formatReferralMoney, normalizeReferralCurrency } from './referralPayout';
import { compareExactMoney } from '@/lib/exact-money';

interface Partner {
  id: string;
  name: string;
  email: string;
  referral_code: string;
  commission_rate: number;
  currency?: string | null;
  total_referrals: number;
  successful_conversions: number;
  total_earned: string;
  pending_payout: string;
  /** Settled out-of-band transfers; distinct from what was earned. */
  total_paid?: string;
}

interface ReferralPartnersTableProps {
  partners: Partner[];
  onPayout: (partnerId: string) => void;
}

export function ReferralPartnersTable({ partners, onPayout }: ReferralPartnersTableProps) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Partner</TableHead>
          <TableHead>Code</TableHead>
          <TableHead>Commission</TableHead>
          <TableHead>Conversions</TableHead>
          <TableHead>Total Earned</TableHead>
          <TableHead>Paid</TableHead>
          <TableHead>Pending</TableHead>
          <TableHead sx={{ textAlign: 'right' }}>Actions</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {partners.map((partner) => (
          <TableRow key={partner.id}>
            <TableCell>
              <div>
                <Box sx={{ fontWeight: 500 }}>{partner.name}</Box>
                <Box sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>{partner.email}</Box>
              </div>
            </TableCell>
            <TableCell>
              <Badge variant="outline" sx={{ fontFamily: 'monospace' }}>{partner.referral_code}</Badge>
            </TableCell>
            <TableCell>{partner.commission_rate}%</TableCell>
            <TableCell>
              {partner.successful_conversions}/{partner.total_referrals}
            </TableCell>
            <TableCell sx={{ fontWeight: 500 }}>
              {formatReferralMoney(partner.total_earned, partner.currency)}
            </TableCell>
            <TableCell>
              {formatReferralMoney(partner.total_paid ?? '0.00', partner.currency)}
            </TableCell>
            <TableCell>
              <Box component="span" sx={compareExactMoney(partner.pending_payout, '0.00') === 1 ? { color: 'warning.main', fontWeight: 500 } : undefined}>
                {formatReferralMoney(partner.pending_payout, partner.currency)}
              </Box>
            </TableCell>
            <TableCell sx={{ textAlign: 'right' }}>
              <Button
                variant="outline"
                size="sm"
                onClick={() => onPayout(partner.id)}
                disabled={compareExactMoney(partner.pending_payout, '0.00') !== 1 || !normalizeReferralCurrency(partner.currency)}
              >
                <CheckCircleIcon sx={{ height: 16, width: 16, mr: 0.5 }} />
                Record payout
              </Button>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
