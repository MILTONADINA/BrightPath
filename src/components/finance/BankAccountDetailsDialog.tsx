import { useState } from "react";
import DownloadIcon from "@mui/icons-material/Download";
import RefreshIcon from "@mui/icons-material/Refresh";
import TrendingDownIcon from "@mui/icons-material/TrendingDown";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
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
import { supabase } from "@/integrations/supabase/client";
import {
  useBankTransactions,
  useSyncBankAccount,
} from "@/hooks/useBankAccounts";
import { toast } from "sonner";
import { exportToExcel } from "@/lib/excel-utils";
import type { BankTransaction } from "@/types/database";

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
    queryFn: async () => {
      const { data, error } = await supabase
        .from("bank_accounts")
        .select("*")
        .eq("id", accountId)
        .single();

      if (error) throw error;
      return data;
    },
    enabled: open && !!accountId,
  });

  const { data: transactions, isLoading: isLoadingTransactions } =
    useBankTransactions(accountId, 100);
  const syncMutation = useSyncBankAccount();
  const [isExporting, setIsExporting] = useState(false);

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
      <DialogContent className="sm:max-w-[900px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Account Details: {accountName}</DialogTitle>
          <DialogDescription>
            View account information and transaction history
          </DialogDescription>
        </DialogHeader>

        {isLoadingAccount ? (
          <div className="flex items-center justify-center py-8">
            <LoadingSpinner />
          </div>
        ) : account ? (
          <div className="space-y-6 py-4">
            {/* Account Summary */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-sm font-medium text-muted-foreground">
                  Bank Name
                </p>
                <p className="text-lg">{account.bank_name || "N/A"}</p>
              </div>
              <div>
                <p className="text-sm font-medium text-muted-foreground">
                  Account Number
                </p>
                <p className="text-lg font-mono">
                  •••• {account.account_number?.slice(-4) || "N/A"}
                </p>
              </div>
              <div>
                <p className="text-sm font-medium text-muted-foreground">
                  Account Type
                </p>
                <p className="text-lg capitalize">
                  {account.account_type || "N/A"}
                </p>
              </div>
              <div>
                <p className="text-sm font-medium text-muted-foreground">
                  Current Balance
                </p>
                <p className="text-2xl font-bold">
                  {formatCurrency(
                    account.balance || 0,
                    account.currency || "KES"
                  )}
                </p>
              </div>
              <div>
                <p className="text-sm font-medium text-muted-foreground">
                  Status
                </p>
                <Badge variant={account.is_active ? "default" : "secondary"}>
                  {account.is_active ? "Active" : "Inactive"}
                </Badge>
              </div>
              <div>
                <p className="text-sm font-medium text-muted-foreground">
                  Last Sync
                </p>
                <p className="text-sm">
                  {account.last_sync_at
                    ? format(
                        new Date(account.last_sync_at),
                        "MMM dd, yyyy HH:mm"
                      )
                    : "Never"}
                </p>
              </div>
            </div>

            {/* Transactions */}
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-semibold">Recent Transactions</h3>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleSync}
                    disabled={syncMutation.isPending}
                  >
                    <RefreshIcon
                      className={`mr-2 h-4 w-4 ${
                        syncMutation.isPending ? "animate-spin" : ""
                      }`}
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
                      className={`mr-2 h-4 w-4 ${
                        isExporting ? "animate-spin" : ""
                      }`}
                    />
                    Export
                  </Button>
                </div>
              </div>

              {isLoadingTransactions ? (
                <div className="flex items-center justify-center py-8">
                  <LoadingSpinner />
                </div>
              ) : transactions && transactions.length > 0 ? (
                <div className="rounded-md border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Date</TableHead>
                        <TableHead>Description</TableHead>
                        <TableHead>Reference</TableHead>
                        <TableHead className="text-right">Amount</TableHead>
                        <TableHead className="text-right">Balance</TableHead>
                        <TableHead>Status</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {transactions.map((txn: BankTransaction) => {
                        return (
                          <TableRow key={txn.id}>
                            <TableCell className="text-sm">
                              {txn.transaction_date
                                ? format(
                                    new Date(txn.transaction_date),
                                    "MMM dd, yyyy"
                                  )
                                : "N/A"}
                              <br />
                              <span className="text-xs text-muted-foreground">
                                {txn.transaction_date
                                  ? format(
                                      new Date(txn.transaction_date),
                                      "HH:mm"
                                    )
                                  : ""}
                              </span>
                            </TableCell>
                            <TableCell>
                              <div className="flex items-center gap-2">
                                {txn.type === "credit" ? (
                                  <TrendingUpIcon className="h-4 w-4 text-success" />
                                ) : (
                                  <TrendingDownIcon className="h-4 w-4 text-destructive" />
                                )}
                                <span>{txn.description || "N/A"}</span>
                              </div>
                            </TableCell>
                            <TableCell className="font-mono text-xs">
                              {txn.reference_number || "N/A"}
                            </TableCell>
                            <TableCell
                              className={`text-right font-semibold ${
                                txn.type === "credit"
                                  ? "text-success"
                                  : "text-destructive"
                              }`}
                            >
                              {txn.type === "credit" ? "+" : "-"}
                              {formatCurrency(
                                txn.amount || 0,
                                account.currency || "KES"
                              )}
                            </TableCell>
                            <TableCell className="text-right font-medium">
                              {formatCurrency(
                                txn.balance_after || 0,
                                account.currency || "KES"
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
                </div>
              ) : (
                <div className="text-center py-8 text-muted-foreground">
                  <p>No transactions found for this account.</p>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="text-center py-8 text-muted-foreground">
            <p>Account not found.</p>
          </div>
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
