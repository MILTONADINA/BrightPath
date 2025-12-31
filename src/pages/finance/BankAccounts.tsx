import { useState } from "react";
import AddIcon from "@mui/icons-material/Add";
import BusinessIcon from "@mui/icons-material/Business";
import DownloadIcon from "@mui/icons-material/Download";
import RefreshIcon from "@mui/icons-material/Refresh";
import TrendingDownIcon from "@mui/icons-material/TrendingDown";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import { useQuery } from "@tanstack/react-query";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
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
import { PageHeader } from "@/components/shared/PageHeader";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { formatCurrency } from "@/lib/utils";
import { format } from "date-fns";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import {
  useBankAccounts,
  useBankTransactions,
  useSyncBankAccount,
} from "@/hooks/useBankAccounts";
import type { BankTransaction } from "@/types/database";
import { BankAccountDetailsDialog } from "@/components/finance/BankAccountDetailsDialog";
import { ConnectBankAccountDialog } from "@/components/finance/ConnectBankAccountDialog";
import ExcelJS from "exceljs";

const BankAccounts = () => {
  const { profile } = useAuth();
  const [selectedAccountId, setSelectedAccountId] = useState<string | null>(
    null
  );
  const [detailsDialogOpen, setDetailsDialogOpen] = useState(false);
  const [connectDialogOpen, setConnectDialogOpen] = useState(false);
  const [isExporting, setIsExporting] = useState(false);

  const { data: accounts, isLoading: isLoadingAccounts } = useBankAccounts();
  const { data: transactions, isLoading: isLoadingTransactions } =
    useBankTransactions(undefined, 20);
  const syncAllMutation = useSyncBankAccount();

  const totalBalance =
    accounts?.reduce((sum, acc) => sum + (acc.balance || 0), 0) || 0;
  const activeAccounts = accounts?.filter((acc) => acc.is_active) || [];
  const unreconciledCount =
    transactions?.filter((txn: BankTransaction) => !txn.is_reconciled).length ||
    0;

  // Calculate this month's net change
  const thisMonthChange =
    transactions
      ?.filter((txn: BankTransaction) => {
        if (!txn.transaction_date) return false;
        const txnDate = new Date(txn.transaction_date);
        const now = new Date();
        return (
          txnDate.getMonth() === now.getMonth() &&
          txnDate.getFullYear() === now.getFullYear()
        );
      })
      .reduce((sum: number, txn: BankTransaction) => {
        const amount = txn.amount || 0;
        return sum + (txn.type === "credit" ? amount : -amount);
      }, 0) || 0;

  const handleRefresh = () => {
    if (accounts && accounts.length > 0) {
      // Sync the first active account as a demo
      const activeAccount = accounts.find((acc) => acc.is_active);
      if (activeAccount) {
        syncAllMutation.mutate(activeAccount.id);
      }
    } else {
      toast.info("No accounts to sync. Add a bank account first.");
    }
  };

  const handleViewAccount = (accountId: string) => {
    setSelectedAccountId(accountId);
    setDetailsDialogOpen(true);
  };

  const handleExport = async () => {
    if (!transactions || transactions.length === 0) {
      toast.error("No transactions to export");
      return;
    }

    setIsExporting(true);
    try {
      const timestamp = new Date().toISOString().split("T")[0];
      const filename = `bank_transactions_${timestamp}`;

      const exportData = transactions.map((txn: BankTransaction) => {
        return {
          Date: txn.transaction_date
            ? format(new Date(txn.transaction_date), "yyyy-MM-dd HH:mm")
            : "N/A",
          Account: txn.bank_accounts?.name || "N/A",
          Bank: txn.bank_accounts?.bank_name || "N/A",
          Description: txn.description || "N/A",
          Type: txn.type || "N/A",
          Amount: txn.amount || 0,
          "Balance After": txn.balance_after || 0,
          "Reference Number": txn.reference_number || "N/A",
          Category: txn.category || "N/A",
          Reconciled: txn.is_reconciled ? "Yes" : "No",
        };
      });

      const workbook = new ExcelJS.Workbook();
      const ws = workbook.addWorksheet("Transactions");

      // Add headers and data
      if (exportData.length > 0) {
        ws.addRow(Object.keys(exportData[0]));
        exportData.forEach((row) => ws.addRow(Object.values(row)));
      }

      // Download file
      const buffer = await workbook.xlsx.writeBuffer();
      const blob = new Blob([buffer], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `${filename}.xlsx`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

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
    <div className="space-y-6">
      <PageHeader
        title="Bank Accounts"
        description="Manage bank accounts and view transactions"
        actions={
          <div className="flex gap-2">
            <Button
              variant="outline"
              onClick={handleRefresh}
              disabled={syncAllMutation.isPending || !accounts?.length}
            >
              <RefreshIcon
                className={`mr-2 h-4 w-4 ${
                  syncAllMutation.isPending ? "animate-spin" : ""
                }`}
              />
              Sync
            </Button>
            <Button onClick={() => setConnectDialogOpen(true)}>
              <AddIcon className="mr-2 h-4 w-4" />
              Add Account
            </Button>
          </div>
        }
      />

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Total Balance
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{formatCurrency(totalBalance)}</p>
            <p className="text-xs text-muted-foreground mt-1">
              Across {accounts?.length || 0}{" "}
              {accounts?.length === 1 ? "account" : "accounts"}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Active Accounts
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{activeAccounts.length}</p>
            <p className="text-xs text-success mt-1">All synced</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              This Month
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p
              className={`text-2xl font-bold ${
                thisMonthChange >= 0 ? "text-success" : "text-destructive"
              }`}
            >
              {thisMonthChange >= 0 ? "+" : ""}
              {formatCurrency(thisMonthChange)}
            </p>
            <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1">
              {thisMonthChange >= 0 ? (
                <TrendingUpIcon className="h-3 w-3" />
              ) : (
                <TrendingDownIcon className="h-3 w-3" />
              )}
              This month
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Pending
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{unreconciledCount}</p>
            <p className="text-xs text-muted-foreground mt-1">
              Unreconciled transactions
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <BusinessIcon className="h-5 w-5" />
            Connected Accounts
          </CardTitle>
          <CardDescription>Your linked bank accounts</CardDescription>
        </CardHeader>
        <CardContent>
          {isLoadingAccounts ? (
            <div className="flex items-center justify-center py-8">
              <LoadingSpinner />
            </div>
          ) : accounts && accounts.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Account Name</TableHead>
                  <TableHead>Bank</TableHead>
                  <TableHead>Account Number</TableHead>
                  <TableHead className="text-right">Balance</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Last Sync</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {accounts.map((account) => (
                  <TableRow key={account.id}>
                    <TableCell className="font-medium">
                      {account.name || "N/A"}
                    </TableCell>
                    <TableCell>{account.bank_name || "N/A"}</TableCell>
                    <TableCell className="font-mono text-sm">
                      •••• {account.account_number?.slice(-4) || "N/A"}
                    </TableCell>
                    <TableCell className="text-right font-semibold">
                      {formatCurrency(
                        account.balance || 0,
                        account.currency || "KES"
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={account.is_active ? "default" : "secondary"}
                      >
                        {account.is_active ? "Active" : "Inactive"}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {account.last_sync_at
                        ? format(
                            new Date(account.last_sync_at),
                            "MMM dd, HH:mm"
                          )
                        : "Never"}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleViewAccount(account.id)}
                      >
                        View
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <div className="text-center py-8 text-muted-foreground">
              <p>No bank accounts found. Add an account to get started.</p>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Recent Transactions</CardTitle>
              <CardDescription>
                Latest bank activity across all accounts
              </CardDescription>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={handleExport}
              disabled={isExporting || !transactions?.length}
            >
              <DownloadIcon
                className={`mr-2 h-4 w-4 ${isExporting ? "animate-spin" : ""}`}
              />
              {isExporting ? "Exporting..." : "Export"}
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date</TableHead>
                <TableHead>Description</TableHead>
                <TableHead>Account</TableHead>
                <TableHead>Reference</TableHead>
                <TableHead className="text-right">Amount</TableHead>
                <TableHead className="text-right">Balance</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoadingTransactions ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-8">
                    <LoadingSpinner />
                  </TableCell>
                </TableRow>
              ) : transactions && transactions.length > 0 ? (
                transactions.map((txn: BankTransaction) => {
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
                            ? format(new Date(txn.transaction_date), "HH:mm")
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
                      <TableCell className="text-sm text-muted-foreground">
                        {txn.bank_accounts?.name || "N/A"}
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
                        {formatCurrency(txn.amount || 0)}
                      </TableCell>
                      <TableCell className="text-right font-medium">
                        {formatCurrency(txn.balance_after || 0)}
                      </TableCell>
                    </TableRow>
                  );
                })
              ) : (
                <TableRow>
                  <TableCell
                    colSpan={6}
                    className="text-center py-8 text-muted-foreground"
                  >
                    <p>No transactions found.</p>
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Account Details Dialog */}
      {selectedAccountId && (
        <BankAccountDetailsDialog
          open={detailsDialogOpen}
          onOpenChange={setDetailsDialogOpen}
          accountId={selectedAccountId}
          accountName={
            accounts?.find((acc) => acc.id === selectedAccountId)?.name ||
            "Account"
          }
        />
      )}

      {/* Connect Bank Account Dialog */}
      <ConnectBankAccountDialog
        open={connectDialogOpen}
        onOpenChange={setConnectDialogOpen}
      />
    </div>
  );
};

export default BankAccounts;
