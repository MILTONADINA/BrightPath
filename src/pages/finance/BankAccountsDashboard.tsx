/**
 * Bank Accounts Dashboard
 * View and manage bank accounts and transactions
 */

import AccountBalanceIcon from "@mui/icons-material/AccountBalance";
import { ErrorState } from "@/components/shared/ErrorState";
import SyncIcon from "@mui/icons-material/Sync";
import ReceiptLongIcon from "@mui/icons-material/ReceiptLong";
import AccountBalanceWalletIcon from "@mui/icons-material/AccountBalanceWallet";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { IconButton } from "@mui/material";
import { useBankAccounts, useBankTransactions, useSyncBankAccount } from "@/hooks/useBankAccounts";
import { format } from "date-fns";
import { useTranslation } from "react-i18next";

interface BankAccount { id: string; name: string; bank_name: string; account_number: string; balance?: number; currency?: string; is_active: boolean; }
interface BankTransaction { id: string; amount: number; transaction_type?: string; status?: string; transaction_date: string; reference?: string; bank_accounts?: { name: string; bank_name: string; } }

export default function BankAccountsDashboard() {
  const { t } = useTranslation('pages');
  const { data: accounts, isLoading: accountsLoading, error: accountsError } = useBankAccounts();
  const { data: transactions, isLoading: transactionsLoading, error: transactionsError } = useBankTransactions();
  const syncAccount = useSyncBankAccount();

  const isLoading = accountsLoading || transactionsLoading;
  const error = accountsError || transactionsError;

  if (isLoading) {
    return <div className="flex items-center justify-center min-h-[400px]"><CircularProgress className="h-8 w-8 animate-spin text-primary" /></div>;
  }


  // Error state
  if (error) {
    return (
      <ErrorState
        error={error}
        title="Failed to load"
        message="Please try again or contact support."
      />
    );
  }
  const typedAccounts = (accounts || []) as BankAccount[];
  const typedTransactions = (transactions || []) as BankTransaction[];
  const totalBalance = typedAccounts.reduce((s, a) => s + (a.balance || 0), 0);

  return (
    <div className="space-y-6">
      <PageHeader title="Bank Accounts Dashboard" description="View and manage bank accounts and transactions" />

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Accounts</CardTitle>
            <AccountBalanceIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">{typedAccounts.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Balance</CardTitle>
            <AccountBalanceWalletIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-green-600">{totalBalance.toLocaleString()}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Transactions</CardTitle>
            <ReceiptLongIcon className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-purple-600">{typedTransactions.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active</CardTitle>
            <SyncIcon className="h-4 w-4 text-orange-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-orange-600">{typedAccounts.filter(a => a.is_active).length}</div></CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Bank Accounts</CardTitle><CardDescription>{typedAccounts.length} accounts</CardDescription></CardHeader>
        <CardContent>
          {typedAccounts.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Bank</TableHead><TableHead>Account #</TableHead><TableHead className="text-right">Balance</TableHead><TableHead className="text-center">Actions</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedAccounts.map((account) => (
                  <TableRow key={account.id}>
                    <TableCell className="font-medium">{account.name}</TableCell>
                    <TableCell>{account.bank_name}</TableCell>
                    <TableCell><Badge variant="outline">{account.account_number}</Badge></TableCell>
                    <TableCell className="text-right font-bold">{account.currency || ""} {(account.balance || 0).toLocaleString()}</TableCell>
                    <TableCell className="text-center">
                      <Button size="sm" variant="outline" onClick={() => syncAccount.mutate(account.id)} disabled={syncAccount.isPending}>
                        <SyncIcon className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<div className="text-center py-12 text-muted-foreground"><AccountBalanceIcon className="h-12 w-12 mx-auto mb-4 opacity-20" /><p>No bank accounts</p></div>)}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Recent Transactions</CardTitle><CardDescription>{typedTransactions.length} transactions</CardDescription></CardHeader>
        <CardContent>
          {typedTransactions.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Account</TableHead><TableHead>Type</TableHead><TableHead className="text-right">Amount</TableHead><TableHead className="text-center">Status</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedTransactions.slice(0, 15).map((tx) => (
                  <TableRow key={tx.id}>
                    <TableCell>{format(new Date(tx.transaction_date), "MMM d, yyyy")}</TableCell>
                    <TableCell>{tx.bank_accounts?.name || "-"}</TableCell>
                    <TableCell><Badge variant="outline">{tx.transaction_type || "transfer"}</Badge></TableCell>
                    <TableCell className="text-right font-bold">{tx.amount.toLocaleString()}</TableCell>
                    <TableCell className="text-center"><Badge className={tx.status === "completed" ? "bg-green-100 text-green-800" : "bg-yellow-100 text-yellow-800"}>{tx.status || "pending"}</Badge></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<div className="text-center py-8 text-muted-foreground">No transactions</div>)}
        </CardContent>
      </Card>
    </div>
  );
}
