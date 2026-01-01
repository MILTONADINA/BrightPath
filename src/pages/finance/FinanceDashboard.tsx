/**
 * Finance Dashboard
 * Comprehensive finance dashboard for fee management and collections
 * Matches specification: Metrics, recent invoices, and quick actions
 */

import { useQuery } from "@tanstack/react-query";
import AddIcon from "@mui/icons-material/Add";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CreditCardIcon from "@mui/icons-material/CreditCard";
import DescriptionIcon from "@mui/icons-material/Description";
import DownloadIcon from "@mui/icons-material/Download";
import ErrorIcon from "@mui/icons-material/Error";
import SettingsIcon from "@mui/icons-material/Settings";
import { useNavigate } from "react-router-dom";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/shared/PageHeader";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { ErrorState } from "@/components/shared/ErrorState";
import { DataTable } from "@/components/table/DataTable";
import { useAuth } from "@/contexts/AuthContext";
import { useRecentInvoices, useRecentPayments, useFinanceStats } from "@/hooks/use-finance";
import { supabase } from "@/integrations/supabase/client";
import { formatCurrency } from "@/lib/utils";
import { format } from "date-fns";

interface InvoiceRow {
  id: string;
  invoice_number: string;
  student_name: string;
  total_amount: number;
  paid_amount: number;
  balance: number;
  due_date: string | null;
  status: string;
}

interface PaymentWithDetails {
  id: string;
  amount: number;
  method: string;
  created_at: string;
  invoices?: {
    invoice_number: string;
    students?: {
      profiles?: {
        full_name: string;
      };
    };
  };
}

interface PaymentRecord {
  id: string;
  amount?: number;
  method?: string;
  payment_date?: string;
  created_at?: string;
  students?: { profiles?: { full_name?: string } };
  invoices?: { invoice_number?: string };
}

export default function FinanceDashboard() {
  const navigate = useNavigate();
  const { profile } = useAuth(); // kept for context if needed, though stats are now user-agnostic on frontend (backend handles scope)

  // Fetch fee statistics from backend
  const { data: feeStats, isLoading: statsLoading, error: statsError } = useFinanceStats();

  // Get recent invoices and payments
  const { data: recentInvoicesData, isLoading: invoicesLoading, error: invoicesError } = useRecentInvoices(10);
  const { data: recentPaymentsData, isLoading: paymentsLoading, error: paymentsError } = useRecentPayments(10);

  // Transform recent invoices to match InvoiceRow format
  const safeInvoicesData = Array.isArray(recentInvoicesData) ? recentInvoicesData : [];
  const recentInvoices: InvoiceRow[] = safeInvoicesData.map((inv) => {
    const totalAmount = inv.total_amount || 0;
    const paidAmount = inv.paid_amount || 0;
    const balance = totalAmount - paidAmount;

    return {
      id: inv.id,
      invoice_number: inv.invoice_number,
      student_name: inv.students?.profiles?.full_name || "Unknown",
      total_amount: totalAmount,
      paid_amount: paidAmount,
      balance,
      due_date: inv.due_date || "",
      status: inv.status,
    };
  }) || [];

  const isLoading = statsLoading || invoicesLoading || paymentsLoading;

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <LoadingSpinner />
      </div>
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

  // Calculate collection rate
  const collectionRate = feeStats && feeStats.totalInvoiced > 0
    ? (feeStats.totalCollected / feeStats.totalInvoiced) * 100
    : 0;

  // Define invoice table columns
  const invoiceColumns = [
    {
      accessorKey: "invoice_number",
      header: "Invoice #",
      cell: ({ row }: { row: { original: InvoiceRow } }) => (
        <Button
          variant="link"
          className="h-auto p-0 font-mono text-sm"
          onClick={() => navigate(`/finance/invoices`)} // Navigate to list for now, or detail if implemented
        >
          {row.original.invoice_number}
        </Button>
      ),
    },
    {
      accessorKey: "student_name",
      header: "Student",
    },
    {
      accessorKey: "total_amount",
      header: "Amount",
      cell: ({ row }: { row: { original: InvoiceRow } }) =>
        formatCurrency(row.original.total_amount),
    },
    {
      accessorKey: "paid_amount",
      header: "Paid",
      cell: ({ row }: { row: { original: InvoiceRow } }) =>
        formatCurrency(row.original.paid_amount),
    },
    {
      accessorKey: "balance",
      header: "Balance",
      cell: ({ row }: { row: { original: InvoiceRow } }) =>
        formatCurrency(row.original.balance),
    },
    {
      accessorKey: "due_date",
      header: "Due Date",
      cell: ({ row }: { row: { original: InvoiceRow } }) =>
        row.original.due_date ? format(new Date(row.original.due_date), "MMM d, yyyy") : "N/A",
    },
    {
      accessorKey: "status",
      header: "Status",
      cell: ({ row }: { row: { original: InvoiceRow } }) => {
        const status = row.original.status;
        const variants: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
          paid: "default",
          partial: "secondary",
          overdue: "destructive",
          pending: "outline",
        };
        const colors: Record<string, string> = {
          paid: "text-green-600",
          partial: "text-yellow-600",
          overdue: "text-red-600",
          pending: "text-gray-600",
        };
        return (
          <Badge variant={variants[status] || "outline"} className={colors[status]}>
            {status.charAt(0).toUpperCase() + status.slice(1)}
          </Badge>
        );
      },
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Finance Dashboard"
        description="Fee management and collections overview"
      />

      {/* Top Metrics Cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Total Revenue
            </CardTitle>
            <AttachMoneyIcon className="h-5 w-5 text-success" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {formatCurrency(feeStats?.totalCollected || 0)}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Sum of all paid invoices
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Outstanding Balances
            </CardTitle>
            <ErrorIcon className="h-5 w-5 text-destructive" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {formatCurrency(feeStats?.totalPending || 0)}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Total unpaid amount
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Pending Invoices
            </CardTitle>
            <DescriptionIcon className="h-5 w-5 text-warning" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{feeStats?.pendingCount || 0}</div>
            <p className="text-xs text-muted-foreground mt-1">
              Invoices awaiting payment
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Collection Rate
            </CardTitle>
            <CheckCircleIcon className="h-5 w-5 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {collectionRate.toFixed(1)}%
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Of {formatCurrency(feeStats?.totalInvoiced || 0)} invoiced
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Recent Invoices Table */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Recent Invoices</CardTitle>
              <CardDescription>Latest invoices and their payment status</CardDescription>
            </div>
            <Button variant="outline" size="sm" onClick={() => navigate("/finance/invoices")}>
              View All <ArrowForwardIcon className="ml-2 h-4 w-4" />
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {invoicesError ? (
            <ErrorState
              error={invoicesError}
              title="Failed to load invoices"
              message="Unable to load recent invoices. Please try again."
              className="min-h-[200px]"
            />
          ) : recentInvoices && recentInvoices.length > 0 ? (
            <DataTable
              columns={invoiceColumns}
              data={recentInvoices}
              searchable={false}
            />
          ) : (
            <div className="text-center py-8 text-muted-foreground">
              <DescriptionIcon className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>No invoices yet</p>
              <Button
                variant="outline"
                className="mt-4"
                onClick={() => navigate("/finance/invoices?action=create")}
              >
                Create Your First Invoice
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Recent Payments */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Recent Payments</CardTitle>
              <CardDescription>Latest payment transactions</CardDescription>
            </div>
            <Button variant="outline" size="sm" onClick={() => navigate("/finance/payments")}>
              View All <ArrowForwardIcon className="ml-2 h-4 w-4" />
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {paymentsError ? (
            <ErrorState
              error={paymentsError}
              title="Failed to load payments"
              message="Unable to load recent payments. Please try again."
              className="min-h-[200px]"
            />
          ) : recentPaymentsData && recentPaymentsData.length > 0 ? (
            <div className="space-y-3">
              {recentPaymentsData.slice(0, 5).map((payment: PaymentRecord) => {
                const paymentAmount = Number(payment.amount) || 0;
                // Use students relation if available, or fall back
                const studentName = payment.students?.profiles?.full_name || "Unknown Student";
                const invoiceNumber = payment.invoices?.invoice_number || "N/A";
                const paymentMethod = payment.method || "unknown";
                const createdAt = payment.payment_date || payment.created_at || new Date().toISOString();

                return (
                  <div
                    key={payment.id}
                    className="flex items-center justify-between p-3 border rounded-lg"
                  >
                    <div className="flex-1">
                      <p className="font-medium">
                        {studentName}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        Invoice: {invoiceNumber} • {format(new Date(createdAt), "MMM d, yyyy")}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-semibold text-success">
                        {formatCurrency(paymentAmount)}
                      </p>
                      <Badge variant="outline" className="mt-1 capitalize">
                        {String(paymentMethod)}
                      </Badge>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="text-center py-8 text-muted-foreground">
              <CreditCardIcon className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>No payments yet</p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Quick Actions */}
      <Card>
        <CardHeader>
          <CardTitle>Quick Actions</CardTitle>
          <CardDescription>Common finance tasks and shortcuts</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-4">
            <Button
              variant="outline"
              className="h-20 flex flex-col gap-2"
              onClick={() => navigate("/finance/invoices?action=create")}
            >
              <AddIcon className="h-5 w-5" />
              <span>Create Invoice</span>
            </Button>
            <Button
              variant="outline"
              className="h-20 flex flex-col gap-2"
              onClick={() => navigate("/finance/payments?action=record")}
            >
              <CreditCardIcon className="h-5 w-5" />
              <span>Record Payment</span>
            </Button>
            <Button
              variant="outline"
              className="h-20 flex flex-col gap-2"
              onClick={() => navigate("/finance/fee-profiles")}
            >
              <SettingsIcon className="h-5 w-5" />
              <span>Fee Structure Setup</span>
            </Button>
            <Button
              variant="outline"
              className="h-20 flex flex-col gap-2"
              onClick={() => navigate("/finance/reports")}
            >
              <DownloadIcon className="h-5 w-5" />
              <span>Download Report</span>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
