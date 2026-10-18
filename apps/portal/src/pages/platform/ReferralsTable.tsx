/**
 * Referrals list table
 * Extracted from ReferralProgramManager.tsx (300-line portal cap).
 */

import { formatDistanceToNow } from "date-fns";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import Box from "@mui/material/Box";
import { formatReferralMoney } from "./referralPayout";

export interface ReferralRow {
  id: string;
  partner_id: string;
  partner_name: string;
  tenant_name: string;
  status: "pending" | "converted" | "expired";
  commission_amount: string;
  currency?: string | null;
  created_at: string;
}

export function ReferralsTable({ referrals }: { referrals: ReferralRow[] }) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Referred Tenant</TableHead>
          <TableHead>Partner</TableHead>
          <TableHead>Status</TableHead>
          <TableHead>Commission</TableHead>
          <TableHead>Date</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {referrals.map((referral) => (
          <TableRow key={referral.id}>
            <TableCell sx={{ fontWeight: 500 }}>{referral.tenant_name}</TableCell>
            <TableCell>{referral.partner_name}</TableCell>
            <TableCell>
              <Badge
                variant={
                  referral.status === "converted" ? "default" :
                  referral.status === "pending" ? "secondary" : "destructive"
                }
              >
                {referral.status}
              </Badge>
            </TableCell>
            <TableCell>{formatReferralMoney(referral.commission_amount, referral.currency)}</TableCell>
            <TableCell sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
              {formatDistanceToNow(new Date(referral.created_at), { addSuffix: true })}
            </TableCell>
          </TableRow>
        ))}
        {referrals.length === 0 ? (
          <TableRow>
            <TableCell colSpan={5}>
              <Box sx={{ py: 3, textAlign: 'center', color: 'text.secondary' }}>
                No referrals recorded yet.
              </Box>
            </TableCell>
          </TableRow>
        ) : null}
      </TableBody>
    </Table>
  );
}
