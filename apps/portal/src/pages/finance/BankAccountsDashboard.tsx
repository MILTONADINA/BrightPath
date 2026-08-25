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

import { useBankAccounts, useBankTransactions, useSyncBankAccount } from "@/hooks/useBankAccounts";
import { format } from "date-fns";

import Box from "@mui/material/Box";
import { sumExactMoney } from '@/lib/exact-money';
import { formatCurrency } from '@/lib/utils';

interface BankAccount { id: string; name: string; bank_name: string; account_number: string; balance?: string; currency?: string; is_active: boolean; }
interface BankTransaction { id: string; amount: string; currency?: string; transaction_type?: string; status?: string; transaction_date: string; reference?: string; bank_accounts?: { name: string; bank_name: string; } }

export default function BankAccountsDashboard() {
  const { data: accounts, isLoading: accountsLoading, error: accountsError } = useBankAccounts();
  const { data: transactions, isLoading: transactionsLoading, error: transactionsError } = useBankTransactions();
  const syncAccount = useSyncBankAccount();

  const isLoading = accountsLoading || transactionsLoading;
  const error = accountsError || transactionsError;

  if (isLoading) {
    return <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}><CircularProgress size={32} sx={{ color: 'primary.main' }} /></Box>;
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
  const balanceCurrencies = new Set(typedAccounts.map((account) => account.currency).filter(Boolean));
  const totalBalance = sumExactMoney(typedAccounts.map((account) => account.balance ?? '0.00'), 'bank balance');
  const totalBalanceLabel = balanceCurrencies.size === 1
    ? formatCurrency(totalBalance, [...balanceCurrencies][0]!)
    : balanceCurrencies.size === 0 && typedAccounts.length === 0
      ? '0'
      : 'Mixed currencies';

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Bank Accounts Dashboard" description="View and manage bank accounts and transactions" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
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
            <AccountBalanceWalletIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{totalBalanceLabel}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Transactions</CardTitle>
            <ReceiptLongIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>{typedTransactions.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Active</CardTitle>
            <SyncIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'orange.600' }}>{typedAccounts.filter(a => a.is_active).length}</Box></CardContent>
        </Card>
      </Box>

      <Card>
        <CardHeader><CardTitle>Bank Accounts</CardTitle><CardDescription>{typedAccounts.length} accounts</CardDescription></CardHeader>
        <CardContent>
          {typedAccounts.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Bank</TableHead><TableHead>Account #</TableHead><TableHead sx={{ textAlign: 'right' }}>Balance</TableHead><TableHead sx={{ textAlign: 'center' }}>Actions</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedAccounts.map((account) => (
                  <TableRow key={account.id}>
                    <TableCell sx={{ fontWeight: 500 }}>{account.name}</TableCell>
                    <TableCell>{account.bank_name}</TableCell>
                    <TableCell><Badge variant="outline">{account.account_number}</Badge></TableCell>
                    <TableCell sx={{ textAlign: 'right', fontWeight: 700 }}>{account.currency ? formatCurrency(account.balance ?? '0.00', account.currency) : 'Currency unavailable'}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>
                      <Button size="sm" variant="outline" onClick={() => syncAccount.mutate(account.id)} disabled={syncAccount.isPending}>
                        <SyncIcon sx={{ height: 16, width: 16 }} />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}><AccountBalanceIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} /><p>No bank accounts</p></Box>)}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Recent Transactions</CardTitle><CardDescription>{typedTransactions.length} transactions</CardDescription></CardHeader>
        <CardContent>
          {typedTransactions.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Account</TableHead><TableHead>Type</TableHead><TableHead sx={{ textAlign: 'right' }}>Amount</TableHead><TableHead sx={{ textAlign: 'center' }}>Status</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedTransactions.slice(0, 15).map((tx) => (
                  <TableRow key={tx.id}>
                    <TableCell>{format(new Date(tx.transaction_date), "MMM d, yyyy")}</TableCell>
                    <TableCell>{tx.bank_accounts?.name || "-"}</TableCell>
                    <TableCell><Badge variant="outline">{tx.transaction_type || "transfer"}</Badge></TableCell>
                    <TableCell sx={{ textAlign: 'right', fontWeight: 700 }}>{tx.currency ? formatCurrency(tx.amount, tx.currency) : tx.amount}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}><Badge className={tx.status === "completed" ? "bg-green-100 text-green-800" : "bg-yellow-100 text-yellow-800"}>{tx.status || "pending"}</Badge></TableCell>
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
