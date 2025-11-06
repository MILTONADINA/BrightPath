import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PageHeader } from "@/components/shared/PageHeader";
import { Building2, Plus, Download, RefreshCw, TrendingUp, TrendingDown } from "lucide-react";
import { formatCurrency } from "@/lib/utils";
import { format } from "date-fns";

const BankAccounts = () => {
  const [isRefreshing, setIsRefreshing] = useState(false);

  const accounts = [
    {
      id: "1",
      name: "KCB Bank - Operations",
      accountNumber: "1234567890",
      bank: "KCB Bank Kenya",
      balance: 2450000,
      currency: "KES",
      status: "active",
      lastSync: new Date(),
    },
    {
      id: "2",
      name: "Equity Bank - Payroll",
      accountNumber: "0987654321",
      bank: "Equity Bank",
      balance: 1820000,
      currency: "KES",
      status: "active",
      lastSync: new Date(),
    },
    {
      id: "3",
      name: "Co-operative Bank - Savings",
      accountNumber: "5555444433",
      bank: "Co-operative Bank",
      balance: 580000,
      currency: "KES",
      status: "active",
      lastSync: new Date(),
    },
  ];

  const recentTransactions = [
    {
      id: "1",
      date: new Date(),
      description: "Tuition Payment - John Doe",
      type: "credit",
      amount: 45000,
      balance: 2450000,
      reference: "TXN001234",
      account: "KCB Bank - Operations",
    },
    {
      id: "2",
      date: new Date(Date.now() - 86400000),
      description: "Salary Payment",
      type: "debit",
      amount: 320000,
      balance: 2405000,
      reference: "TXN001235",
      account: "Equity Bank - Payroll",
    },
    {
      id: "3",
      date: new Date(Date.now() - 172800000),
      description: "Exam Fees - Multiple Students",
      type: "credit",
      amount: 125000,
      balance: 2725000,
      reference: "TXN001236",
      account: "KCB Bank - Operations",
    },
    {
      id: "4",
      date: new Date(Date.now() - 259200000),
      description: "Utility Bills Payment",
      type: "debit",
      amount: 68000,
      balance: 2600000,
      reference: "TXN001237",
      account: "KCB Bank - Operations",
    },
  ];

  const totalBalance = accounts.reduce((sum, acc) => sum + acc.balance, 0);

  const handleRefresh = () => {
    setIsRefreshing(true);
    setTimeout(() => setIsRefreshing(false), 2000);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Bank Accounts"
        description="Manage bank accounts and view transactions"
        actions={
          <div className="flex gap-2">
            <Button variant="outline" onClick={handleRefresh} disabled={isRefreshing}>
              <RefreshCw className={`mr-2 h-4 w-4 ${isRefreshing ? "animate-spin" : ""}`} />
              Sync
            </Button>
            <Button>
              <Plus className="mr-2 h-4 w-4" />
              Add Account
            </Button>
          </div>
        }
      />

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Total Balance</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{formatCurrency(totalBalance)}</p>
            <p className="text-xs text-muted-foreground mt-1">Across {accounts.length} accounts</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Active Accounts</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{accounts.filter(a => a.status === "active").length}</p>
            <p className="text-xs text-success mt-1">All synced</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">This Month</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-success">{formatCurrency(170000)}</p>
            <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1">
              <TrendingUp className="h-3 w-3" />
              +12% from last month
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Pending</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">3</p>
            <p className="text-xs text-muted-foreground mt-1">Unreconciled transactions</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Building2 className="h-5 w-5" />
            Connected Accounts
          </CardTitle>
          <CardDescription>Your linked bank accounts</CardDescription>
        </CardHeader>
        <CardContent>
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
                  <TableCell className="font-medium">{account.name}</TableCell>
                  <TableCell>{account.bank}</TableCell>
                  <TableCell className="font-mono text-sm">•••• {account.accountNumber.slice(-4)}</TableCell>
                  <TableCell className="text-right font-semibold">
                    {formatCurrency(account.balance)}
                  </TableCell>
                  <TableCell>
                    <Badge variant="default" className="bg-success">
                      {account.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {format(account.lastSync, "MMM dd, HH:mm")}
                  </TableCell>
                  <TableCell className="text-right">
                    <Button variant="ghost" size="sm">View</Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Recent Transactions</CardTitle>
              <CardDescription>Latest bank activity across all accounts</CardDescription>
            </div>
            <Button variant="outline" size="sm">
              <Download className="mr-2 h-4 w-4" />
              Export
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
              {recentTransactions.map((txn) => (
                <TableRow key={txn.id}>
                  <TableCell className="text-sm">
                    {format(txn.date, "MMM dd, yyyy")}
                    <br />
                    <span className="text-xs text-muted-foreground">{format(txn.date, "HH:mm")}</span>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      {txn.type === "credit" ? (
                        <TrendingUp className="h-4 w-4 text-success" />
                      ) : (
                        <TrendingDown className="h-4 w-4 text-destructive" />
                      )}
                      <span>{txn.description}</span>
                    </div>
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">{txn.account}</TableCell>
                  <TableCell className="font-mono text-xs">{txn.reference}</TableCell>
                  <TableCell className={`text-right font-semibold ${
                    txn.type === "credit" ? "text-success" : "text-destructive"
                  }`}>
                    {txn.type === "credit" ? "+" : "-"}{formatCurrency(txn.amount)}
                  </TableCell>
                  <TableCell className="text-right font-medium">
                    {formatCurrency(txn.balance)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
};

export default BankAccounts;
