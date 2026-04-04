import TrendingDownIcon from "@mui/icons-material/TrendingDown";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatCurrency } from "@/lib/utils";
import { format } from "date-fns";
import type { BankTransaction } from "@/types/database";
import { Box } from "@mui/material";

interface BankTransactionsTableProps {
  transactions: BankTransaction[];
  currency: string;
}

export function BankTransactionsTable({ transactions, currency }: BankTransactionsTableProps) {
  return (
    <Box sx={{ borderRadius: 1, border: 1, borderColor: 'divider' }}>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Date</TableHead>
            <TableHead>Description</TableHead>
            <TableHead>Reference</TableHead>
            <TableHead sx={{ textAlign: 'right' }}>Amount</TableHead>
            <TableHead sx={{ textAlign: 'right' }}>Balance</TableHead>
            <TableHead>Status</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {transactions.map((txn: BankTransaction) => {
            return (
              <TableRow key={txn.id}>
                <TableCell sx={{ fontSize: '0.875rem' }}>
                  {txn.transaction_date
                    ? format(
                        new Date(txn.transaction_date),
                        "MMM dd, yyyy"
                      )
                    : "N/A"}
                  <br />
                  <Box component="span" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                    {txn.transaction_date
                      ? format(
                          new Date(txn.transaction_date),
                          "HH:mm"
                        )
                      : ""}
                  </Box>
                </TableCell>
                <TableCell>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    {txn.type === "credit" ? (
                      <TrendingUpIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
                    ) : (
                      <TrendingDownIcon sx={{ height: 16, width: 16, color: 'error.main' }} />
                    )}
                    <span>{txn.description || "N/A"}</span>
                  </Box>
                </TableCell>
                <TableCell sx={{ fontFamily: 'monospace', fontSize: '0.75rem' }}>
                  {txn.reference_number || "N/A"}
                </TableCell>
                <TableCell
                  sx={{ textAlign: 'right', fontWeight: 600, color: txn.type === 'credit' ? 'success.main' : 'error.main' }}
                >
                  {txn.type === "credit" ? "+" : "-"}
                  {formatCurrency(
                    txn.amount || 0,
                    currency
                  )}
                </TableCell>
                <TableCell sx={{ textAlign: 'right', fontWeight: 500 }}>
                  {formatCurrency(
                    txn.balance_after || 0,
                    currency
                  )}
                </TableCell>
                <TableCell>
                  <Badge
                    variant={
                      txn.is_reconciled ? "default" : "outline"
                    }
                  >
                    {txn.is_reconciled ? "Reconciled" : "Pending"}
                  </Badge>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </Box>
  );
}
