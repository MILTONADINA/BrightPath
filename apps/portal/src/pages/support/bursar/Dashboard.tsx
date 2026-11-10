import { CLIENT_ROW_EXPORT_ADMITTED } from "@/lib/release/clientRowExport";
﻿import { useState } from "react";
import { useNavigate } from "react-router-dom";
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

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { format } from "date-fns";
import { useBursarStats, useRecentPayments, useOutstandingAccounts, useSendPaymentReminder, Invoice, Payment } from "@/hooks/useBursar";
import { neutralizeSpreadsheetValue } from "@/lib/spreadsheet-safe";
import { useTenantConfig } from "@/hooks/useTenantConfig";
import { isPastDueDay, tenantToday } from "@/lib/date/tenant-day";
import { formatCurrency as formatMoneyByCode } from "@/lib/utils";
import { formatStoredFeeBalance, formatStoredFeeMoney } from "@/lib/fee-currency";

import { Box } from "@mui/material";
import { alpha } from "@mui/material/styles";
import { formatDbDate } from "@/lib/db-calendar-date";
import { ErrorState } from "@/components/shared/ErrorState";
import { fetchPaymentsForExport } from "@/lib/api/financial";
import { toast } from "sonner";

export default function BursarDashboard() {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState("overview");
  const [isExporting, setIsExporting] = useState(false);
  const { data: stats, isLoading, error: statsError, refetch: refetchStats } = useBursarStats();
  const { data: recentPayments, error: paymentsError, refetch: refetchPayments } = useRecentPayments();
  const { data: outstandingAccounts, error: accountsError, refetch: refetchAccounts } = useOutstandingAccounts();
  const sendReminderMutation = useSendPaymentReminder();

  const { formatCurrency: formatTenantMoney, locale } = useTenantConfig();

  // invoices.due_date is @db.Date — a calendar DAY that Prisma serialises as
  // UTC midnight. The row predicate below used to be
  // `new Date(account.due_date) < new Date()`, which flipped to "(Overdue)" the
  // instant UTC rolled over: 03:00 in Nairobi, 01:00 in Lagos. Every tenant east
  // of UTC therefore saw an invoice due TODAY painted red for its entire working
  // day, while the server's own rule (finance-dashboard.service.ts:43-46,
  // `due_date: { lt: startOfTenantLocalDay(...) }`) still counted it as current.
  // Compare calendar days in the TENANT's zone, so due-today is never overdue.
  const today = tenantToday(locale?.timezone);

  // The KPI totals come from /financial/stats, which narrows its aggregate to
  // ONE currency and now returns which. Hard-coding en-KE/KES labelled a
  // Nigerian school's naira totals "KSh" — a ~300x misstatement of what is owed.
  // Per-row amounts are formatted from each row's OWN currency column instead,
  // because the payment and invoice lists are not narrowed by that aggregate.
  const formatStatsMoney = (amount: unknown) =>
    stats?.currency ? formatMoneyByCode(amount, stats.currency) : formatTenantMoney(amount);

  const handleExport = async () => {
    if (!CLIENT_ROW_EXPORT_ADMITTED) return;
    setIsExporting(true);
    try {
      const payments = await fetchPaymentsForExport();
      const rows = payments.map((p) => [
      `${p.students?.first_name ?? ""} ${p.students?.last_name ?? ""}`.trim(),
      p.students?.admission_number ?? "",
      p.payment_method ?? "",
      p.reference_number ?? "",
      String(p.amount ?? 0),
      p.currency ?? "KES",
      p.created_at ?? "",
    ]);
    // Currency is a column, not an assumption: an amount without its unit is not a
    // sum of money, and this file is opened in a spreadsheet away from the UI.
      const header = ["Student", "Admission", "Method", "Reference", "Amount", "Currency", "Date"];
      const csv = [header, ...rows]
        .map((r) => r.map((c) => `"${String(neutralizeSpreadsheetValue(c)).replace(/"/g, '""')}"`).join(","))
        .join("\n");
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `bursar-payments-${format(new Date(), "yyyy-MM-dd")}.csv`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Payment export failed");
    } finally {
      setIsExporting(false);
    }
  };

  const statCards = [
    { label: "Total Expected", value: formatStatsMoney(stats?.totalExpected || 0), icon: AttachMoneyIcon, color: "info.main", trend: null },
    { label: "Collected", value: formatStatsMoney(stats?.totalCollected || 0), icon: TrendingUpIcon, color: "success.main", trend: { direction: "up", percent: stats?.collectionRate || 0 } },
    { label: "Outstanding", value: formatStatsMoney(stats?.outstanding || 0), icon: ErrorIcon, color: "warning.main", trend: null },
    { label: "Today's Collections", value: stats?.todayCollections == null ? "Not available" : formatStatsMoney(stats.todayCollections), icon: ReceiptIcon, color: "secondary.main", trend: null },
  ];

  // INV-TRUTH-001: a rejected finance read is not zero revenue and must never
  // become the success claim "All fees collected". Keep outages distinct from
  // genuine zero/empty results and let the operator retry every failed read.
  const readError = statsError || paymentsError || accountsError;
  if (readError) {
    return <ErrorState error={readError} retry={() => void Promise.all([refetchStats(), refetchPayments(), refetchAccounts()])} />;
  }

  return (
    <Box sx={{ maxWidth: 'lg', mx: 'auto', p: 3, display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div><Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Bursar Dashboard</Box><Box component="p" sx={{ color: 'text.secondary' }}>Fee collection, financial reporting, and account management</Box></div>
        <Box sx={{ display: 'flex', gap: 1 }}>{CLIENT_ROW_EXPORT_ADMITTED && <Button variant="outline" onClick={() => void handleExport()} disabled={isExporting}><DownloadIcon sx={{ mr: 1, height: 16, width: 16 }} />{isExporting ? "Exporting…" : "Export"}</Button>}<Button onClick={() => void navigate("/finance/payments-receipts")}><CreditCardIcon sx={{ mr: 1, height: 16, width: 16 }} />Record Payment</Button></Box>
      </Box>

      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { lg: 'repeat(4, 1fr)' } }}>{statCards.map((stat) => (<Card key={stat.label}><CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}><CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>{stat.label}</CardTitle><stat.icon sx={{ fontSize: 16, color: stat.color }} /></CardHeader><CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{isLoading ? "..." : stat.value}</Box>{stat.trend && (<Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', display: 'flex', alignItems: 'center' }}><CallMadeIcon sx={{ height: 12, width: 12, color: 'success.main', mr: 0.5 }} />{stat.trend.percent}% collection rate</Box>)}</CardContent></Card>))}</Box>

      <Card><CardHeader><CardTitle>Collection Progress</CardTitle><CardDescription>Overall fee collection for current term</CardDescription></CardHeader>
        <CardContent><Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}><Box sx={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.875rem' }}><span>Collected: {formatStatsMoney(stats?.totalCollected || 0)}</span><span>{stats?.collectionRate || 0}%</span></Box><Progress value={stats?.collectionRate || 0} sx={{ height: 12 }} /><Box sx={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', color: 'text.secondary' }}><span>{stats?.paidInvoices || 0} invoices paid</span><span>{stats?.pendingInvoices || 0} pending</span></Box></Box></CardContent>
      </Card>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList><TabsTrigger value="overview">Payments</TabsTrigger><TabsTrigger value="outstanding">Outstanding</TabsTrigger><TabsTrigger value="reports">Reports</TabsTrigger></TabsList>

        <TabsContent value="overview">
          <Card><CardHeader><CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}><ReceiptIcon sx={{ height: 20, width: 20 }} />Recent Payments</CardTitle><CardDescription>Latest fee payments received</CardDescription></CardHeader>
            <CardContent>{recentPayments && recentPayments.length > 0 ? (<Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>{recentPayments.map((payment: Payment) => (<Box key={payment.id} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 2, border: 1, borderColor: 'divider', borderRadius: 2 }}><div><Box component="p" sx={{ fontWeight: 500 }}>{payment.students?.first_name} {payment.students?.last_name}</Box><Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{payment.students?.admission_number} • {payment.payment_method?.replace("_", " ")}</Box><Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Ref: {payment.reference_number || "N/A"} • {format(new Date(payment.created_at), "PP p")}</Box></div><Box sx={{ textAlign: 'right' }}><Box component="p" sx={{ fontWeight: 700, color: 'success.main' }}>{formatStoredFeeMoney(payment.amount, payment.currency)}</Box><Badge variant="secondary"><CheckCircleIcon sx={{ height: 12, width: 12, mr: 0.5 }} />Received</Badge></Box></Box>))}</Box>) : (<Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}><ReceiptIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 1, opacity: 0.5 }} /><p>No recent payments</p></Box>)}</CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="outstanding">
          <Card><CardHeader><CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}><ErrorIcon sx={{ height: 20, width: 20, color: 'warning.main' }} />Outstanding Balances</CardTitle><CardDescription>Accounts with pending fee payments</CardDescription></CardHeader>
            <CardContent>{outstandingAccounts && outstandingAccounts.length > 0 ? (<Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>{outstandingAccounts.map((account: Invoice) => { const isOverdue = isPastDueDay(account.due_date, today); return (<Box key={account.id} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 2, border: 1, borderRadius: '8px', borderColor: isOverdue ? 'error.light' : 'divider', bgcolor: isOverdue ? (t) => alpha(t.palette.error.main, 0.08) : 'transparent' }}><div><Box component="p" sx={{ fontWeight: 500 }}>{account.students?.first_name} {account.students?.last_name}</Box><Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{account.students?.admission_number}</Box>{account.due_date && (<Box component="p" sx={{ fontSize: '0.75rem', color: isOverdue ? 'error.main' : 'text.secondary', fontWeight: isOverdue ? 500 : 400 }}>Due: {formatDbDate(account.due_date, "PP")}{isOverdue && " (Overdue)"}</Box>)}</div><Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}><Box sx={{ textAlign: 'right', mr: 1 }}><Box component="p" sx={{ fontWeight: 700, color: 'warning.main' }}>{formatStoredFeeBalance(account.total_amount, account.paid_amount, account.currency)}</Box><Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Paid: {formatStoredFeeMoney(account.paid_amount, account.currency)}</Box></Box><Button size="sm" variant="outline" onClick={() => sendReminderMutation.mutate(account.id)} disabled={sendReminderMutation.isPending}>Send Reminder</Button></Box></Box>); })}</Box>) : (<Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}><CheckCircleIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 1, color: 'success.main' }} /><Box component="p" sx={{ fontWeight: 500 }}>All fees collected</Box><Box component="p" sx={{ fontSize: '0.875rem' }}>No outstanding balances</Box></Box>)}</CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="reports">
          <Card><CardHeader><CardTitle>Financial Reports</CardTitle><CardDescription>Generate financial statements and summaries</CardDescription></CardHeader>
            <CardContent><Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { md: 'repeat(3, 1fr)' } }}><Button variant="outline" onClick={() => void navigate("/finance/reports")} sx={{ height: 80, flexDirection: 'column' }}><PieChartIcon sx={{ height: 24, width: 24, mb: 1 }} />Collection Summary</Button><Button variant="outline" onClick={() => void navigate("/finance/student-summary")} sx={{ height: 80, flexDirection: 'column' }}><DescriptionIcon sx={{ height: 24, width: 24, mb: 1 }} />Fee Statement</Button><Button variant="outline" onClick={() => void navigate("/finance/analytics")} sx={{ height: 80, flexDirection: 'column' }}><TrendingUpIcon sx={{ height: 24, width: 24, mb: 1 }} />Trend Analysis</Button></Box></CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </Box>
  );
}
