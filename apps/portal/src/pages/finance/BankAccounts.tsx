import { useState } from "react";
import AddIcon from "@mui/icons-material/Add";
import BusinessIcon from "@mui/icons-material/Business";
import RefreshIcon from "@mui/icons-material/Refresh";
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
import { neutralizeSpreadsheetValue } from "@/lib/spreadsheet-safe";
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

import Box from "@mui/material/Box";
import { BankAccountsStatsCards } from "./BankAccountsStatsCards";
import { BankTransactionsTable } from "./BankTransactionsTable";

const BankAccounts = () => {
  useAuth();
  const [selectedAccountId, setSelectedAccountId] = useState<string | null>(null);
  const [detailsDialogOpen, setDetailsDialogOpen] = useState(false);
  const [connectDialogOpen, setConnectDialogOpen] = useState(false);
  const [isExporting, setIsExporting] = useState(false);

  const { data: accounts, isLoading: isLoadingAccounts } = useBankAccounts();
  const { data: transactions, isLoading: isLoadingTransactions } = useBankTransactions(undefined, 20);
  const syncAllMutation = useSyncBankAccount();

  const totalBalance = accounts?.reduce((sum, acc) => sum + (acc.balance || 0), 0) || 0;
  const activeAccounts = accounts?.filter((acc) => acc.is_active) || [];
  const unreconciledCount = transactions?.filter((txn: BankTransaction) => !txn.is_reconciled).length || 0;

  // Calculate this month's net change
  const thisMonthChange = transactions
    ?.filter((txn: BankTransaction) => {
      if (!txn.transaction_date) return false;
      const txnDate = new Date(txn.transaction_date);
      const now = new Date();
      return txnDate.getMonth() === now.getMonth() && txnDate.getFullYear() === now.getFullYear();
    })
    .reduce((sum: number, txn: BankTransaction) => {
      const amount = txn.amount || 0;
      return sum + (txn.type === "credit" ? amount : -amount);
    }, 0) || 0;

  const handleRefresh = () => {
    if (accounts && accounts.length > 0) {
      const activeAccount = accounts.find((acc) => acc.is_active);
      if (activeAccount) syncAllMutation.mutate(activeAccount.id);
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
      const exportData = transactions.map((txn: BankTransaction) => ({
        Date: txn.transaction_date ? format(new Date(txn.transaction_date), "yyyy-MM-dd HH:mm") : "N/A",
        Account: txn.bank_accounts?.name || "N/A",
        Bank: txn.bank_accounts?.bank_name || "N/A",
        Description: txn.description || "N/A",
        Type: txn.type || "N/A",
        Amount: txn.amount || 0,
        "Balance After": txn.balance_after || 0,
        "Reference Number": txn.reference_number || "N/A",
        Category: txn.category || "N/A",
        Reconciled: txn.is_reconciled ? "Yes" : "No",
      }));
      const ExcelJS = await import("exceljs");
      const workbook = new ExcelJS.Workbook();
      const ws = workbook.addWorksheet("Transactions");
      if (exportData.length > 0) {
        ws.addRow(Object.keys(exportData[0]));
        exportData.forEach((row) => ws.addRow(Object.values(row).map(neutralizeSpreadsheetValue)));
      }
      const buffer = await workbook.xlsx.writeBuffer();
      const blob = new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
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
      const errorMessage = error instanceof Error ? error.message : "Failed to export";
      const { prodConsole } = await import("@/lib/production-logger");
      prodConsole.error("Failed to export bank transactions:", error);
      toast.error(`Failed to export: ${errorMessage}`);
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader
        title="Bank Accounts"
        description="Manage bank accounts and view transactions"
        actions={
          <Box sx={{ display: 'flex', gap: 1 }}>
            <Button variant="outline" onClick={handleRefresh} disabled={syncAllMutation.isPending || !accounts?.length}>
              <RefreshIcon className={`mr-2 h-4 w-4 ${syncAllMutation.isPending ? "animate-spin" : ""}`} />
              Sync
            </Button>
            <Button onClick={() => setConnectDialogOpen(true)}>
              <AddIcon sx={{ mr: 1, height: 16, width: 16 }} />
              Add Account
            </Button>
          </Box>
        }
      />

      <BankAccountsStatsCards
        totalBalance={totalBalance}
        accountCount={accounts?.length || 0}
        activeAccountsCount={activeAccounts.length}
        thisMonthChange={thisMonthChange}
        unreconciledCount={unreconciledCount}
      />

      <Card>
        <CardHeader>
          <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <BusinessIcon sx={{ height: 20, width: 20 }} />
            Connected Accounts
          </CardTitle>
          <CardDescription>Your linked bank accounts</CardDescription>
        </CardHeader>
        <CardContent>
          {isLoadingAccounts ? (
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', py: 4 }}>
              <LoadingSpinner />
            </Box>
          ) : accounts && accounts.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Account Name</TableHead>
                  <TableHead>Bank</TableHead>
                  <TableHead>Account Number</TableHead>
                  <TableHead sx={{ textAlign: 'right' }}>Balance</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Last Sync</TableHead>
                  <TableHead sx={{ textAlign: 'right' }}>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {accounts.map((account) => (
                  <TableRow key={account.id}>
                    <TableCell sx={{ fontWeight: 500 }}>{account.name || "N/A"}</TableCell>
                    <TableCell>{account.bank_name || "N/A"}</TableCell>
                    <TableCell sx={{ fontFamily: 'monospace', fontSize: '0.875rem' }}>
                      •••• {account.account_number?.slice(-4) || "N/A"}
                    </TableCell>
                    <TableCell sx={{ textAlign: 'right', fontWeight: 600 }}>
                      {formatCurrency(account.balance || 0, account.currency || "KES")}
                    </TableCell>
                    <TableCell>
                      <Badge variant={account.is_active ? "default" : "secondary"}>
                        {account.is_active ? "Active" : "Inactive"}
                      </Badge>
                    </TableCell>
                    <TableCell sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                      {account.last_sync_at ? format(new Date(account.last_sync_at), "MMM dd, HH:mm") : "Never"}
                    </TableCell>
                    <TableCell sx={{ textAlign: 'right' }}>
                      <Button variant="ghost" size="sm" onClick={() => handleViewAccount(account.id)}>View</Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
              <p>No bank accounts found. Add an account to get started.</p>
            </Box>
          )}
        </CardContent>
      </Card>

      <BankTransactionsTable
        transactions={transactions}
        isLoading={isLoadingTransactions}
        isExporting={isExporting}
        onExport={handleExport}
      />

      {selectedAccountId && (
        <BankAccountDetailsDialog
          open={detailsDialogOpen}
          onOpenChange={setDetailsDialogOpen}
          accountId={selectedAccountId}
          accountName={accounts?.find((acc) => acc.id === selectedAccountId)?.name || "Account"}
        />
      )}

      <ConnectBankAccountDialog open={connectDialogOpen} onOpenChange={setConnectDialogOpen} />
    </Box>
  );
};

export default BankAccounts;
