import { useState } from "react";
import DownloadIcon from "@mui/icons-material/Download";
import RefreshIcon from "@mui/icons-material/Refresh";
import { useQuery } from "@tanstack/react-query";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { BankTransactionsTable } from "./BankTransactionsTable";
import { formatFeeAggregate, resolveNamedFeeCurrency } from "@/lib/fee-currency";
import { format } from "date-fns";
import { fetchBankAccountById } from "@/lib/api/financial";
import {
  useBankTransactions,
  useSyncBankAccount,
} from "@/hooks/useBankAccounts";
import { toast } from "sonner";
import { exportToExcel } from "@/lib/excel-utils";
import type { BankTransaction } from "@/types/database";
import { Box } from "@mui/material";

interface BankAccountDetailsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  accountId: string;
  accountName: string;
}

export function BankAccountDetailsDialog({
  open,
  onOpenChange,
  accountId,
  accountName,
}: BankAccountDetailsDialogProps) {
  const { data: account, isLoading: isLoadingAccount } = useQuery({
    queryKey: ["bank-account", accountId],
    queryFn: () => fetchBankAccountById(accountId),
    enabled: open && !!accountId,
  });

  const { data: transactions, isLoading: isLoadingTransactions } =
    useBankTransactions(accountId, 100);
  const syncMutation = useSyncBankAccount();
  const [isExporting, setIsExporting] = useState(false);
  const rawAccountCurrency = account && "currency" in account ? account.currency : undefined;
  const accountCurrencyResolution = resolveNamedFeeCurrency(rawAccountCurrency);
  const accountCurrency = accountCurrencyResolution.kind === "single"
    ? accountCurrencyResolution.currency
    : null;

  const handleSync = () => {
    syncMutation.mutate(accountId);
  };

  const handleExport = async () => {
    if (!transactions || transactions.length === 0) {
      toast.error("No transactions to export");
      return;
    }

    setIsExporting(true);
    try {
      const timestamp = new Date().toISOString().split("T")[0];
      const filename = `bank_transactions_${accountName.replace(
        /\s+/g,
        "_"
      )}_${timestamp}`;

      const exportData = transactions.map((txn: BankTransaction) => {
        return {
          Date: txn.transaction_date
            ? format(new Date(txn.transaction_date), "yyyy-MM-dd HH:mm")
            : "N/A",
          Description: txn.description || "N/A",
          Type: txn.type || "N/A",
          Amount: txn.amount || 0,
          "Balance After": txn.balance_after || 0,
          "Reference Number": txn.reference_number || "N/A",
          Category: txn.category || "N/A",
          Reconciled: txn.is_reconciled ? "Yes" : "No",
        };
      });

      await exportToExcel(exportData, filename, "Transactions");

      toast.success("Transactions exported successfully");
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : "Failed to export";
      const { prodConsole } = await import("@/lib/production-logger");
      prodConsole.error("Failed to export bank transactions:", error);
      toast.error(`Failed to export: ${errorMessage}`);
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent sx={{ maxWidth: { sm: '900px' }, maxHeight: '90vh', overflowY: 'auto' }}>
        <DialogHeader>
          <DialogTitle>Account Details: {accountName}</DialogTitle>
          <DialogDescription>
            View account information and transaction history
          </DialogDescription>
        </DialogHeader>

        {isLoadingAccount ? (
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', py: 4 }}>
            <LoadingSpinner />
          </Box>
        ) : account ? (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3, py: 2 }}>
            {/* Account Summary */}
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 2 }}>
              <div>
                <Box component="p" sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>
                  Bank Name
                </Box>
                <Box component="p" sx={{ fontSize: '1.125rem' }}>{account.bank_name || "N/A"}</Box>
              </div>
              <div>
                <Box component="p" sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>
                  Account Number
                </Box>
                <Box component="p" sx={{ fontSize: '1.125rem', fontFamily: 'monospace' }}>
                  •••• {account.account_number?.slice(-4) || "N/A"}
                </Box>
              </div>
              <div>
                <Box component="p" sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>
                  Account Type
                </Box>
                <Box component="p" sx={{ fontSize: '1.125rem', textTransform: 'capitalize' }}>
                  {account.account_type || "N/A"}
                </Box>
              </div>
              <div>
                <Box component="p" sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>
                  Current Balance
                </Box>
                <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
                  {formatFeeAggregate(account.balance ?? 0, accountCurrencyResolution)}
                </Box>
              </div>
              <div>
                <Box component="p" sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>
                  Status
                </Box>
                <Badge variant={account.is_active ? "default" : "secondary"}>
                  {account.is_active ? "Active" : "Inactive"}
                </Badge>
              </div>
              <div>
                <Box component="p" sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>
                  Last Sync
                </Box>
                <Box component="p" sx={{ fontSize: '0.875rem' }}>
                  {account.last_sync_at
                    ? format(
                        new Date(account.last_sync_at),
                        "MMM dd, yyyy HH:mm"
                      )
                    : "Never"}
                </Box>
              </div>
            </Box>

            {/* Transactions */}
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <Box component="h3" sx={{ fontSize: '1.125rem', fontWeight: 600 }}>Recent Transactions</Box>
                <Box sx={{ display: 'flex', gap: 1 }}>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleSync}
                    disabled={syncMutation.isPending}
                  >
                    <RefreshIcon
                      sx={{ mr: 1, height: 16, width: 16, ...(syncMutation.isPending ? { animation: 'spin 1s linear infinite' } : {}) }}
                    />
                    Sync
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleExport}
                    disabled={isExporting || !transactions?.length}
                  >
                    <DownloadIcon
                      sx={{ mr: 1, height: 16, width: 16, ...(isExporting ? { animation: 'spin 1s linear infinite' } : {}) }}
                    />
                    Export
                  </Button>
                </Box>
              </Box>

              {isLoadingTransactions ? (
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', py: 4 }}>
                  <LoadingSpinner />
                </Box>
              ) : transactions && transactions.length > 0 && accountCurrency ? (
                <BankTransactionsTable transactions={transactions} currency={accountCurrency} />
              ) : transactions && transactions.length > 0 ? (
                <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                  <p>Transaction currency unavailable.</p>
                </Box>
              ) : (
                <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                  <p>No transactions found for this account.</p>
                </Box>
              )}
            </Box>
          </Box>
        ) : (
          <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
            <p>Account not found.</p>
          </Box>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
