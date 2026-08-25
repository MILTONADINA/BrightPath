/**
 * Bank Transactions Table
 * Extracted from BankAccounts.tsx for file size compliance
 */

import DownloadIcon from "@mui/icons-material/Download";
import TrendingDownIcon from "@mui/icons-material/TrendingDown";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { formatCurrency } from "@/lib/utils";
import { format } from "date-fns";
import type { BankTransaction } from "@/types/database";
import Box from "@mui/material/Box";

interface BankTransactionsTableProps {
  transactions: BankTransaction[] | undefined;
  isLoading: boolean;
  isExporting: boolean;
  onExport: () => void;
  currency?: string;
}

export function BankTransactionsTable({
  transactions,
  isLoading,
  isExporting,
  onExport,
  currency,
}: BankTransactionsTableProps) {
  return (
    <Card>
      <CardHeader>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <CardTitle>Recent Transactions</CardTitle>
            <CardDescription>Latest bank activity across all accounts</CardDescription>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={onExport}
            disabled={isExporting || !transactions?.length}
          >
            <DownloadIcon className={`mr-2 h-4 w-4 ${isExporting ? "animate-spin" : ""}`} />
            {isExporting ? "Exporting..." : "Export"}
          </Button>
        </Box>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Date</TableHead>
              <TableHead>Description</TableHead>
              <TableHead>Account</TableHead>
              <TableHead>Reference</TableHead>
              <TableHead sx={{ textAlign: 'right' }}>Amount</TableHead>
              <TableHead sx={{ textAlign: 'right' }}>Balance</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={6} sx={{ textAlign: 'center', py: 4 }}>
                  <LoadingSpinner />
                </TableCell>
              </TableRow>
            ) : transactions && transactions.length > 0 ? (
              transactions.map((txn: BankTransaction) => (
                <TableRow key={txn.id}>
                  <TableCell sx={{ fontSize: '0.875rem' }}>
                    {txn.transaction_date
                      ? format(new Date(txn.transaction_date), "MMM dd, yyyy")
                      : "N/A"}
                    <br />
                    <Box component="span" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                      {txn.transaction_date
                        ? format(new Date(txn.transaction_date), "HH:mm")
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
                  <TableCell sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                    {txn.bank_accounts?.name || "N/A"}
                  </TableCell>
                  <TableCell sx={{ fontFamily: 'monospace', fontSize: '0.75rem' }}>
                    {txn.reference_number || "N/A"}
                  </TableCell>
                  <TableCell
                    className={`text-right font-semibold ${
                      txn.type === "credit" ? "text-success" : "text-destructive"
                    }`}
                  >
                    {txn.type === "credit" ? "+" : "-"}
                    {txn.bank_accounts?.currency || currency
                      ? formatCurrency(txn.amount || 0, txn.bank_accounts?.currency ?? currency)
                      : 'Currency unavailable'}
                  </TableCell>
                  <TableCell sx={{ textAlign: 'right', fontWeight: 500 }}>
                    {txn.bank_accounts?.currency || currency
                      ? formatCurrency(txn.balance_after || 0, txn.bank_accounts?.currency ?? currency)
                      : 'Currency unavailable'}
                  </TableCell>
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={6} sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                  <p>No transactions found.</p>
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
