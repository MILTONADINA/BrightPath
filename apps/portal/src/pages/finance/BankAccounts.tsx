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
import {
  formatStoredFeeMoney,
  resolveFeeAggregateCurrency,
} from "@/lib/fee-currency";
import { neutralizeSpreadsheetValue } from "@/lib/spreadsheet-safe";
import { format } from "date-fns";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import {
  useBankAccounts,
  useBankTransactions,
  useSyncBankAccount,
  type BankAccount,
} from "@/hooks/useBankAccounts";
import { BankAccountDetailsDialog } from "@/components/finance/BankAccountDetailsDialog";
import { ConnectBankAccountDialog } from "@/components/finance/ConnectBankAccountDialog";

import Box from "@mui/material/Box";
import { BankAccountsStatsCards } from "./BankAccountsStatsCards";
import { BankTransactionsTable } from "./BankTransactionsTable";
import { negateExactMoney, sumExactMoney } from "@/lib/exact-money";

type DisplayBankAccount = Omit<BankAccount, "balance"> & {
  balance?: string | null;
  currency?: string | null;
  is_active?: boolean;
  last_sync_at?: string | null;
  name?: string;
};

const BankAccounts = () => {
  useAuth();
  const [selectedAccountId, setSelectedAccountId] = useState<string | null>(null);
  const [detailsDialogOpen, setDetailsDialogOpen] = useState(false);
  const [connectDialogOpen, setConnectDialogOpen] = useState(false);
  const [isExporting, setIsExporting] = useState(false);

  const { data: accounts, isLoading: isLoadingAccounts } = useBankAccounts();
  const { data: transactions, isLoading: isLoadingTransactions } = useBankTransactions(undefined, 20);
  const syncAllMutation = useSyncBankAccount();
  const displayedAccounts = (accounts ?? []) as DisplayBankAccount[];
  const balancesComplete = displayedAccounts.every((account) => account.balance != null);

  const totalBalance = sumExactMoney(
    displayedAccounts.map((account) => account.balance ?? "0.00"),
    "bank account balance",
  );
  const totalBalanceCurrency = resolveFeeAggregateCurrency(displayedAccounts, balancesComplete);
  const thisMonthCurrency = resolveFeeAggregateCurrency(displayedAccounts);
  const activeAccounts = displayedAccounts.filter((acc) => acc.is_active);
  const unreconciledCount = transactions?.filter((txn) => !txn.is_reconciled).length || 0;

  // Calculate this month's net change
  const thisMonthChange = transactions
    ?.filter((txn) => {
      if (!txn.transaction_date) return false;
      const txnDate = new Date(txn.transaction_date);
      const now = new Date();
      return txnDate.getMonth() === now.getMonth() && txnDate.getFullYear() === now.getFullYear();
    })
    .reduce(
      (sum, txn) =>
        sumExactMoney(
          [sum, txn.type === "credit" ? txn.amount : negateExactMoney(txn.amount)],
          "bank transaction amount",
        ),
      "0.00",
    ) ?? "0.00";

  const handleRefresh = () => {
    if (displayedAccounts.length > 0) {
      const activeAccount = displayedAccounts.find((acc) => acc.is_active);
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
      const exportData = transactions.map((txn) => ({
        Date: txn.transaction_date ? format(new Date(txn.transaction_date), "yyyy-MM-dd HH:mm") : "N/A",
        Account: txn.bank_accounts?.name || "N/A",
        Bank: txn.bank_accounts?.bank_name || "N/A",
        Description: txn.description || "N/A",
        Type: txn.type || "N/A",
        Amount: txn.amount ?? "0.00",
        "Balance After": txn.balance_after ?? "0.00",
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
        accountCount={displayedAccounts.length}
        activeAccountsCount={activeAccounts.length}
        thisMonthChange={thisMonthChange}
        totalBalanceCurrency={totalBalanceCurrency}
        thisMonthCurrency={thisMonthCurrency}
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
          ) : displayedAccounts.length > 0 ? (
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
                {displayedAccounts.map((account) => (
                  <TableRow key={account.id}>
                    <TableCell sx={{ fontWeight: 500 }}>{account.name || "N/A"}</TableCell>
                    <TableCell>{account.bank_name || "N/A"}</TableCell>
                    <TableCell sx={{ fontFamily: 'monospace', fontSize: '0.875rem' }}>
                      •••• {account.account_number?.slice(-4) || "N/A"}
                    </TableCell>
                    <TableCell sx={{ textAlign: 'right', fontWeight: 600 }}>
                      {formatStoredFeeMoney(account.balance, account.currency)}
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
