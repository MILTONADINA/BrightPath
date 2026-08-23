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

import Box from "@mui/material/Box";
import MenuItem from "@mui/material/MenuItem";
import TextField from "@mui/material/TextField";
import { useState } from "react";

// BankAccount shape is inferred from useBankAccounts() (canonical @/lib/api/financial
// type: account_name / bank_name / account_number / last_synced_at).
// Bank transactions are per-account (GET /finance/bank-accounts/:id/transactions),
// so an account must be selected before any transactions can load.
export default function BankAccountsPage() {
  const { data: accounts, isLoading, error: accountsError, refetch: refetchAccounts } = useBankAccounts();
  const [selectedAccountId, setSelectedAccountId] = useState<string>("");
  // Default to the first account so the Recent Transactions card is populated.
  const effectiveAccountId = selectedAccountId || accounts?.[0]?.id;
  const { data: transactions, error: transactionsError, refetch: refetchTransactions } = useBankTransactions(effectiveAccountId);
  const syncAccount = useSyncBankAccount();

  if (isLoading) {
    return <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}><CircularProgress size={32} sx={{ color: 'primary.main' }} /></Box>;
  }


  // Error state
  const readError = accountsError || transactionsError;
  // INV-TRUTH-001: failed account/transaction reads are not zero accounts,
  // zero recent transactions, or genuine empty tables.
  if (readError) {
    return (
      <ErrorState
        error={readError}
        title="Failed to load"
        message="Please try again or contact support."
        retry={() => void Promise.all([refetchAccounts(), refetchTransactions()])}
      />
    );
  }
  const typedAccounts = accounts || [];
  const typedTransactions = transactions || [];
  const selectedAccount = typedAccounts.find((a) => a.id === effectiveAccountId);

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
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Account Balances</CardTitle>
            <TrendingUpIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>Unavailable</Box>
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>No reconciled bank feed</Box>
          </CardContent>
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
                    <TableCell sx={{ fontWeight: 500 }}>{acc.account_name}</TableCell>
                    <TableCell>{acc.bank_name}</TableCell>
                    <TableCell sx={{ fontFamily: 'monospace' }}>****{acc.account_number?.slice(-4)}</TableCell>
                    <TableCell sx={{ textAlign: 'right', color: 'text.secondary' }}>Unavailable</TableCell>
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
          {typedAccounts.length > 0 && (
            <TextField select size="small" label="Account" value={effectiveAccountId ?? ''} onChange={(e) => setSelectedAccountId(e.target.value)} sx={{ mb: 2, minWidth: 240 }}>
              {typedAccounts.map((a) => (<MenuItem key={a.id} value={a.id}>{a.account_name}</MenuItem>))}
            </TextField>
          )}
          {typedTransactions.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Account</TableHead><TableHead>Description</TableHead><TableHead>Type</TableHead><TableHead sx={{ textAlign: 'right' }}>Amount</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedTransactions.slice(0, 20).map((tx) => {
                  const isCredit = tx.type === 'credit';
                  return (
                    <TableRow key={tx.id}>
                      <TableCell>{format(new Date(tx.transaction_date), "MMM d, yyyy")}</TableCell>
                      <TableCell>{selectedAccount?.account_name || "-"}</TableCell>
                      <TableCell>{tx.description || "-"}</TableCell>
                      <TableCell><Badge variant="outline">{tx.type}</Badge></TableCell>
                      <TableCell sx={{ textAlign: 'right', fontWeight: 700, color: isCredit ? 'success.main' : 'error.main' }}>{isCredit ? "+" : "-"}{Math.abs(tx.amount).toLocaleString()}</TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          ) : (<Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>No transactions</Box>)}
        </CardContent>
      </Card>
    </Box>
  );
}
