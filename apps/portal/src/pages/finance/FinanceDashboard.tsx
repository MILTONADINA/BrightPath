/**
 * Finance Dashboard
 * Comprehensive finance dashboard for fee management and collections
 * Matches specification: Metrics, recent invoices, and quick actions
 */

import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import DescriptionIcon from "@mui/icons-material/Description";
import { useNavigate } from "react-router-dom";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/shared/PageHeader";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { ErrorState } from "@/components/shared/ErrorState";
import { DataTable } from "@/components/table/DataTable";
import { useAuth } from "@/contexts/AuthContext";
import { useRecentInvoices, useRecentPayments, useFinanceStats } from "@/hooks/useFinance";
import Box from "@mui/material/Box";
import { formatStoredFeeMoney } from "@/lib/fee-currency";
import { FinanceMetricsCards } from "./FinanceMetricsCards";
import { RecentPaymentsCard } from "./RecentPaymentsCard";
import { FinanceQuickActions } from "./FinanceQuickActions";
import { formatDbDate } from "@/lib/db-calendar-date";
import {
  exactMoneyRatioPercent,
  normalizeExactMoney,
  subtractExactMoney,
} from "@/lib/exact-money";

interface InvoiceRow {
  id: string;
  invoice_number: string;
  student_name: string;
  total_amount: string;
  paid_amount: string;
  balance: string;
  /**
   * The invoice's own unit. The tiles above are narrowed to ONE currency by
   * invoice-stats.helper; this table is not filtered at all.
   *
   * `null` and `undefined` are DIFFERENT here and must not be collapsed: a
   * stored NULL is a legacy pre-multi-currency row (KES), while an absent
   * field means the wire never carried the column, which fails closed rather
   * than inventing a denomination.
   */
  currency: string | null | undefined;
  due_date: string | null;
  status: string;
}

export default function FinanceDashboard() {
  const navigate = useNavigate();
  useAuth();

  const { data: feeStats, isLoading: statsLoading, error: statsError } = useFinanceStats();
  const { data: recentInvoicesData, isLoading: invoicesLoading, error: invoicesError } = useRecentInvoices(10);
  const { data: recentPaymentsData, isLoading: paymentsLoading, error: paymentsError } = useRecentPayments(10);

  const safeInvoicesData = Array.isArray(recentInvoicesData) ? recentInvoicesData : [];
  const recentInvoices: InvoiceRow[] = safeInvoicesData.map((inv) => {
    const totalAmount = normalizeExactMoney(inv.total_amount) ?? "0.00";
    // Backend returns `amount_paid` (not `paid_amount`).
    const paidAmount = normalizeExactMoney(inv.amount_paid) ?? "0.00";
    // Backend returns flat student fields (`first_name`/`last_name`), no nested profile.
    const studentName = inv.students
      ? `${inv.students.first_name ?? ""} ${inv.students.last_name ?? ""}`.trim()
      : "";
    return {
      id: inv.id,
      invoice_number: inv.invoice_number,
      student_name: studentName || "Unknown",
      total_amount: totalAmount,
      paid_amount: paidAmount,
      balance: subtractExactMoney(totalAmount, paidAmount) ?? "0.00",
      currency: inv.currency,
      due_date: inv.due_date || "",
      status: inv.status,
    };
  }) || [];

  const isLoading = statsLoading || invoicesLoading || paymentsLoading;

  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh' }}>
        <LoadingSpinner />
      </Box>
    );
  }

  if (statsError) {
    return (
      <ErrorState
        error={statsError as Error}
        title="Failed to load dashboard"
        message="We couldn't load the finance dashboard data. Please try again."
        retry={() => window.location.reload()}
      />
    );
  }

  const collectionRate = feeStats
    ? exactMoneyRatioPercent(feeStats.totalCollected, feeStats.totalInvoiced) ?? 0
    : 0;

  const invoiceColumns = [
    {
      accessorKey: "invoice_number",
      header: "Invoice #",
      cell: ({ row }: { row: { original: InvoiceRow } }) => (
        <Button variant="link" sx={{ height: 'auto', p: 0, fontFamily: 'monospace', fontSize: '0.875rem' }} onClick={() => { void navigate(`/finance/invoices`); /* navigate result is handled by the router */ }}>
          {row.original.invoice_number}
        </Button>
      ),
    },
    { accessorKey: "student_name", header: "Student" },
    { accessorKey: "total_amount", header: "Amount", cell: ({ row }: { row: { original: InvoiceRow } }) => formatStoredFeeMoney(row.original.total_amount, row.original.currency) },
    { accessorKey: "paid_amount", header: "Paid", cell: ({ row }: { row: { original: InvoiceRow } }) => formatStoredFeeMoney(row.original.paid_amount, row.original.currency) },
    { accessorKey: "balance", header: "Balance", cell: ({ row }: { row: { original: InvoiceRow } }) => formatStoredFeeMoney(row.original.balance, row.original.currency) },
    { accessorKey: "due_date", header: "Due Date", cell: ({ row }: { row: { original: InvoiceRow } }) => row.original.due_date ? formatDbDate(row.original.due_date, "MMM d, yyyy") : "N/A" },
    {
      accessorKey: "status",
      header: "Status",
      cell: ({ row }: { row: { original: InvoiceRow } }) => {
        const status = row.original.status;
        const variants: Record<string, "default" | "secondary" | "destructive" | "outline" | "success" | "warning"> = { paid: "success", partial: "warning", overdue: "destructive", pending: "outline" };
        return <Badge variant={variants[status] || "outline"}>{status.charAt(0).toUpperCase() + status.slice(1)}</Badge>;
      },
    },
  ];

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Finance Dashboard" description="Fee management and collections overview" />

      <FinanceMetricsCards
        currency={feeStats?.currency ?? null}
        totalCollected={feeStats?.totalCollected ?? "0.00"}
        totalPending={feeStats?.totalPending ?? "0.00"}
        pendingCount={feeStats?.pendingCount || 0}
        collectionRate={collectionRate}
        totalInvoiced={feeStats?.totalInvoiced ?? "0.00"}
      />

      {/* Recent Invoices Table */}
      <Card>
        <CardHeader>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div>
              <CardTitle>Recent Invoices</CardTitle>
              <CardDescription>Latest invoices and their payment status</CardDescription>
            </div>
            <Button variant="outline" size="sm" onClick={() => { void navigate("/finance/invoices"); /* navigate result is handled by the router */ }}>
              View All <ArrowForwardIcon sx={{ ml: 1, height: 16, width: 16 }} />
            </Button>
          </Box>
        </CardHeader>
        <CardContent>
          {invoicesError ? (
            <Box sx={{ minHeight: '200px' }}><ErrorState error={invoicesError} title="Failed to load invoices" message="Unable to load recent invoices. Please try again." /></Box>
          ) : recentInvoices && recentInvoices.length > 0 ? (
            <DataTable columns={invoiceColumns} data={recentInvoices} searchable={false} />
          ) : (
            <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
              <DescriptionIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.5 }} />
              <p>No invoices yet</p>
              <Button variant="outline" sx={{ mt: 2 }} onClick={() => { void navigate("/finance/invoices?action=create"); /* navigate result is handled by the router */ }}>Create Your First Invoice</Button>
            </Box>
          )}
        </CardContent>
      </Card>

      <RecentPaymentsCard payments={recentPaymentsData} error={paymentsError} onViewAll={() => { void navigate("/finance/payments"); /* navigate result is handled by the router */ }} />

      <FinanceQuickActions onNavigate={(to) => { void navigate(to); /* navigate result is handled by the router */ }} />
    </Box>
  );
}
