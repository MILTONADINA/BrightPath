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
import Box from "@mui/material/Box";

interface BankAccount { id: string; name: string; bank_name: string; account_number: string; account_type?: string; current_balance?: number; currency?: string; last_synced_at?: string; }
interface Transaction { id: string; amount: number; transaction_type: string; description?: string; transaction_date: string; bank_accounts?: { name: string }; }

export default function BankAccountsPage() {
  const { t } = useTranslation('pages');
  const { data: accounts, isLoading, error: accountsError } = useBankAccounts();
  const { data: transactions, error: transactionsError } = useBankTransactions();
  const syncAccount = useSyncBankAccount();

  if (isLoading) {
    return <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}><CircularProgress sx={{ height: 32, width: 32, animation: 'spin 1s linear infinite', color: 'primary.main' }} /></Box>;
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
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Bank Accounts" description="Manage school bank accounts" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Accounts</CardTitle>
            <AccountBalanceIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{typedAccounts.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Balance</CardTitle>
            <TrendingUpIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>${totalBalance.toLocaleString()}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Recent Transactions</CardTitle>
            <SyncIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>{typedTransactions.length}</Box></CardContent>
        </Card>
      </Box>

      <Card>
        <CardHeader><CardTitle>Accounts</CardTitle><CardDescription>{typedAccounts.length} bank accounts</CardDescription></CardHeader>
        <CardContent>
          {typedAccounts.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Bank</TableHead><TableHead>Account #</TableHead><TableHead sx={{ textAlign: 'right' }}>Balance</TableHead><TableHead>Last Synced</TableHead><TableHead sx={{ textAlign: 'right' }}>Actions</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedAccounts.map((acc) => (
                  <TableRow key={acc.id}>
                    <TableCell sx={{ fontWeight: 500 }}>{acc.name}</TableCell>
                    <TableCell>{acc.bank_name}</TableCell>
                    <TableCell sx={{ fontFamily: 'monospace' }}>****{acc.account_number?.slice(-4)}</TableCell>
                    <TableCell sx={{ textAlign: 'right', fontWeight: 700 }}>{acc.currency || "$"}{(acc.current_balance || 0).toLocaleString()}</TableCell>
                    <TableCell>{acc.last_synced_at ? format(new Date(acc.last_synced_at), "MMM d, HH:mm") : "Never"}</TableCell>
                    <TableCell sx={{ textAlign: 'right' }}><Button size="sm" variant="ghost" onClick={() => syncAccount.mutate(acc.id)} disabled={syncAccount.isPending}><SyncIcon sx={{ height: 16, width: 16, mr: 0.5 }} />Sync</Button></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}><AccountBalanceIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} /><p>No bank accounts</p></Box>)}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Recent Transactions</CardTitle><CardDescription>Last 50 transactions</CardDescription></CardHeader>
        <CardContent>
          {typedTransactions.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Account</TableHead><TableHead>Description</TableHead><TableHead>Type</TableHead><TableHead sx={{ textAlign: 'right' }}>Amount</TableHead></TableRow></TableHeader>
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
          ) : (<Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>No transactions</Box>)}
        </CardContent>
      </Card>
    </Box>
  );
}
