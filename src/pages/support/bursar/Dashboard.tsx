import { useState } from "react";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import CallMadeIcon from "@mui/icons-material/CallMade";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CreditCardIcon from "@mui/icons-material/CreditCard";
import DescriptionIcon from "@mui/icons-material/Description";
import DownloadIcon from "@mui/icons-material/Download";
import ErrorIcon from "@mui/icons-material/Error";
import PieChartIcon from "@mui/icons-material/PieChart";
import ReceiptIcon from "@mui/icons-material/Receipt";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import { ErrorState } from "@/components/shared/ErrorState";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { format } from "date-fns";
import { useBursarStats, useRecentPayments, useOutstandingAccounts, useSendPaymentReminder, Invoice, Payment } from "@/hooks/useBursar";
import { useTranslation } from "react-i18next";

export default function BursarDashboard() {
  const { t } = useTranslation('pages');
  const [activeTab, setActiveTab] = useState("overview");
  const { data: stats, isLoading, error: statsError } = useBursarStats();
  const { data: recentPayments, error: recentPaymentsError } = useRecentPayments();
  const { data: outstandingAccounts, error: outstandingAccountsError } = useOutstandingAccounts();
  const sendReminderMutation = useSendPaymentReminder();

  const formatCurrency = (amount: number) => new Intl.NumberFormat("en-KE", { style: "currency", currency: "KES" }).format(amount);

  const statCards = [
    { label: "Total Expected", value: formatCurrency(stats?.totalExpected || 0), icon: AttachMoneyIcon, color: "text-blue-600", trend: null },
    { label: "Collected", value: formatCurrency(stats?.totalCollected || 0), icon: TrendingUpIcon, color: "text-green-600", trend: { direction: "up", percent: stats?.collectionRate || 0 } },
    { label: "Outstanding", value: formatCurrency(stats?.outstanding || 0), icon: ErrorIcon, color: "text-orange-600", trend: null },
    { label: "Today's Collections", value: formatCurrency(stats?.todayCollections || 0), icon: ReceiptIcon, color: "text-purple-600", trend: null },
  ];

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div className="flex justify-between items-start">
        <div><h1 className="text-3xl font-bold tracking-tight">Bursar Dashboard</h1><p className="text-muted-foreground">Fee collection, financial reporting, and account management</p></div>
        <div className="flex gap-2"><Button variant="outline"><DownloadIcon className="mr-2 h-4 w-4" />Export</Button><Button><CreditCardIcon className="mr-2 h-4 w-4" />Record Payment</Button></div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">{statCards.map((stat) => (<Card key={stat.label}><CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2"><CardTitle className="text-sm font-medium">{stat.label}</CardTitle><stat.icon className={`h-4 w-4 ${stat.color}`} /></CardHeader><CardContent><div className="text-2xl font-bold">{isLoading ? "..." : stat.value}</div>{stat.trend && (<p className="text-xs text-muted-foreground flex items-center"><CallMadeIcon className="h-3 w-3 text-green-500 mr-1" />{stat.trend.percent}% collection rate</p>)}</CardContent></Card>))}</div>

      <Card><CardHeader><CardTitle>Collection Progress</CardTitle><CardDescription>Overall fee collection for current term</CardDescription></CardHeader>
        <CardContent><div className="space-y-2"><div className="flex justify-between text-sm"><span>Collected: {formatCurrency(stats?.totalCollected || 0)}</span><span>{stats?.collectionRate || 0}%</span></div><Progress value={stats?.collectionRate || 0} className="h-3" /><div className="flex justify-between text-xs text-muted-foreground"><span>{stats?.paidInvoices || 0} invoices paid</span><span>{stats?.pendingInvoices || 0} pending</span></div></div></CardContent>
      </Card>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList><TabsTrigger value="overview">Payments</TabsTrigger><TabsTrigger value="outstanding">Outstanding</TabsTrigger><TabsTrigger value="reports">Reports</TabsTrigger></TabsList>

        <TabsContent value="overview">
          <Card><CardHeader><CardTitle className="flex items-center gap-2"><ReceiptIcon className="h-5 w-5" />Recent Payments</CardTitle><CardDescription>Latest fee payments received</CardDescription></CardHeader>
            <CardContent>{recentPayments && recentPayments.length > 0 ? (<div className="space-y-3">{recentPayments.map((payment: Payment) => (<div key={payment.id} className="flex items-center justify-between p-4 border rounded-lg"><div><p className="font-medium">{payment.students?.first_name} {payment.students?.last_name}</p><p className="text-sm text-muted-foreground">{payment.students?.admission_number} • {payment.payment_method?.replace("_", " ")}</p><p className="text-xs text-muted-foreground">Ref: {payment.reference_number || "N/A"} • {format(new Date(payment.created_at), "PP p")}</p></div><div className="text-right"><p className="font-bold text-green-600">{formatCurrency(payment.amount)}</p><Badge variant="secondary"><CheckCircleIcon className="h-3 w-3 mr-1" />Received</Badge></div></div>))}</div>) : (<div className="text-center py-8 text-muted-foreground"><ReceiptIcon className="h-12 w-12 mx-auto mb-2 opacity-50" /><p>No recent payments</p></div>)}</CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="outstanding">
          <Card><CardHeader><CardTitle className="flex items-center gap-2"><ErrorIcon className="h-5 w-5 text-orange-500" />Outstanding Balances</CardTitle><CardDescription>Accounts with pending fee payments</CardDescription></CardHeader>
            <CardContent>{outstandingAccounts && outstandingAccounts.length > 0 ? (<div className="space-y-3">{outstandingAccounts.map((account: Invoice) => { const balance = (account.amount || 0) - (account.paid_amount || 0); const isOverdue = account.due_date && new Date(account.due_date) < new Date(); return (<div key={account.id} className={`flex items-center justify-between p-4 border rounded-lg ${isOverdue ? "border-red-200 bg-red-50" : ""}`}><div><p className="font-medium">{account.students?.first_name} {account.students?.last_name}</p><p className="text-sm text-muted-foreground">{account.students?.admission_number}</p>{account.due_date && (<p className={`text-xs ${isOverdue ? "text-red-600 font-medium" : "text-muted-foreground"}`}>Due: {format(new Date(account.due_date), "PP")}{isOverdue && " (Overdue)"}</p>)}</div><div className="flex items-center gap-2"><div className="text-right mr-2"><p className="font-bold text-orange-600">{formatCurrency(balance)}</p><p className="text-xs text-muted-foreground">Paid: {formatCurrency(account.paid_amount || 0)}</p></div><Button size="sm" variant="outline" onClick={() => sendReminderMutation.mutate(account.id)} disabled={sendReminderMutation.isPending}>Send Reminder</Button></div></div>); })}</div>) : (<div className="text-center py-8 text-muted-foreground"><CheckCircleIcon className="h-12 w-12 mx-auto mb-2 text-green-500" /><p className="font-medium">All fees collected</p><p className="text-sm">No outstanding balances</p></div>)}</CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="reports">
          <Card><CardHeader><CardTitle>Financial Reports</CardTitle><CardDescription>Generate financial statements and summaries</CardDescription></CardHeader>
            <CardContent><div className="grid gap-4 md:grid-cols-3"><Button variant="outline" className="h-20 flex-col"><PieChartIcon className="h-6 w-6 mb-2" />Collection Summary</Button><Button variant="outline" className="h-20 flex-col"><DescriptionIcon className="h-6 w-6 mb-2" />Fee Statement</Button><Button variant="outline" className="h-20 flex-col"><TrendingUpIcon className="h-6 w-6 mb-2" />Trend Analysis</Button></div></CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
