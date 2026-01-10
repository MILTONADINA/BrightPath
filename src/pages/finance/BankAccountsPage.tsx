/**
 * Bank Accounts
 * View and manage bank accounts
 */

import AccountBalanceIcon from "@mui/icons-material/AccountBalance";
import { ErrorState } from "@/components/shared/ErrorState";
import SyncIcon from "@mui/icons-material/Sync";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { useBankAccounts, useBankTransactions, useSyncBankAccount } from "@/hooks/useBankAccounts";
import { format } from "date-fns";
import { useTranslation } from "react-i18next";

interface BankAccount { id: string; name: string; bank_name: string; account_number: string; account_type?: string; current_balance?: number; currency?: string; last_synced_at?: string; }
interface Transaction { id: string; amount: number; transaction_type: string; description?: string; transaction_date: string; bank_accounts?: { name: string }; }

export default function BankAccountsPage() {
  const { t } = useTranslation('pages');
  const { data: accounts, isLoading, error: accountsError } = useBankAccounts();
  const { data: transactions, error: transactionsError } = useBankTransactions();
  const syncAccount = useSyncBankAccount();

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
  const typedAccounts = (accounts || []) as unknown as BankAccount[];
  const typedTransactions = (transactions || []) as unknown as Transaction[];
  const totalBalance = typedAccounts.reduce((sum, a) => sum + (a.current_balance || 0), 0);

  return (
    <div className="space-y-6">
      <PageHeader title="Bank Accounts" description="Manage school bank accounts" />

      <div className="grid gap-4 md:grid-cols-3">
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
            <TrendingUpIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-green-600">${totalBalance.toLocaleString()}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Recent Transactions</CardTitle>
            <SyncIcon className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-purple-600">{typedTransactions.length}</div></CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Accounts</CardTitle><CardDescription>{typedAccounts.length} bank accounts</CardDescription></CardHeader>
        <CardContent>
          {typedAccounts.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Bank</TableHead><TableHead>Account #</TableHead><TableHead className="text-right">Balance</TableHead><TableHead>Last Synced</TableHead><TableHead className="text-right">Actions</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedAccounts.map((acc) => (
                  <TableRow key={acc.id}>
                    <TableCell className="font-medium">{acc.name}</TableCell>
                    <TableCell>{acc.bank_name}</TableCell>
                    <TableCell className="font-mono">****{acc.account_number?.slice(-4)}</TableCell>
                    <TableCell className="text-right font-bold">{acc.currency || "$"}{(acc.current_balance || 0).toLocaleString()}</TableCell>
                    <TableCell>{acc.last_synced_at ? format(new Date(acc.last_synced_at), "MMM d, HH:mm") : "Never"}</TableCell>
                    <TableCell className="text-right"><Button size="sm" variant="ghost" onClick={() => syncAccount.mutate(acc.id)} disabled={syncAccount.isPending}><SyncIcon className="h-4 w-4 mr-1" />Sync</Button></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<div className="text-center py-12 text-muted-foreground"><AccountBalanceIcon className="h-12 w-12 mx-auto mb-4 opacity-20" /><p>No bank accounts</p></div>)}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Recent Transactions</CardTitle><CardDescription>Last 50 transactions</CardDescription></CardHeader>
        <CardContent>
          {typedTransactions.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Account</TableHead><TableHead>Description</TableHead><TableHead>Type</TableHead><TableHead className="text-right">Amount</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedTransactions.slice(0, 20).map((tx) => (
                  <TableRow key={tx.id}>
                    <TableCell>{format(new Date(tx.transaction_date), "MMM d, yyyy")}</TableCell>
                    <TableCell>{tx.bank_accounts?.name || "-"}</TableCell>
                    <TableCell>{tx.description || "-"}</TableCell>
                    <TableCell><Badge variant="outline">{tx.transaction_type}</Badge></TableCell>
                    <TableCell className={`text-right font-bold ${tx.amount >= 0 ? "text-green-600" : "text-red-600"}`}>{tx.amount >= 0 ? "+" : ""}{tx.amount.toLocaleString()}</TableCell>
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
