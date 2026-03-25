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
import { useRecentInvoices, useRecentPayments, useFinanceStats } from "@/hooks/useFinance";
import { formatCurrency } from "@/lib/utils";
import { format } from "date-fns";
import Box from "@mui/material/Box";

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
          sx={{ height: 'auto', p: 0, fontFamily: 'monospace', fontSize: '0.875rem' }}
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
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader
        title="Finance Dashboard"
        description="Fee management and collections overview"
      />

      {/* Top Metrics Cards */}
      <Box sx={{ gridTemplateColumns: { lg: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>
              Total Revenue
            </CardTitle>
            <AttachMoneyIcon sx={{ height: 20, width: 20, color: 'success.main' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
              {formatCurrency(feeStats?.totalCollected || 0)}
            </Box>
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>
              Sum of all paid invoices
            </Box>
          </CardContent>
        </Card>

        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>
              Outstanding Balances
            </CardTitle>
            <ErrorIcon sx={{ height: 20, width: 20, color: 'error.main' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
              {formatCurrency(feeStats?.totalPending || 0)}
            </Box>
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>
              Total unpaid amount
            </Box>
          </CardContent>
        </Card>

        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>
              Pending Invoices
            </CardTitle>
            <DescriptionIcon sx={{ height: 20, width: 20, color: 'warning.main' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{feeStats?.pendingCount || 0}</Box>
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>
              Invoices awaiting payment
            </Box>
          </CardContent>
        </Card>

        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>
              Collection Rate
            </CardTitle>
            <CheckCircleIcon sx={{ height: 20, width: 20, color: 'primary.main' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
              {collectionRate.toFixed(1)}%
            </Box>
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>
              Of {formatCurrency(feeStats?.totalInvoiced || 0)} invoiced
            </Box>
          </CardContent>
        </Card>
      </Box>

      {/* Recent Invoices Table */}
      <Card>
        <CardHeader>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div>
              <CardTitle>Recent Invoices</CardTitle>
              <CardDescription>Latest invoices and their payment status</CardDescription>
            </div>
            <Button variant="outline" size="sm" onClick={() => navigate("/finance/invoices")}>
              View All <ArrowForwardIcon sx={{ ml: 1, height: 16, width: 16 }} />
            </Button>
          </Box>
        </CardHeader>
        <CardContent>
          {invoicesError ? (
            <ErrorState
              error={invoicesError}
              title="Failed to load invoices"
              message="Unable to load recent invoices. Please try again."
              sx={{ minHeight: '200px' }}
            />
          ) : recentInvoices && recentInvoices.length > 0 ? (
            <DataTable
              columns={invoiceColumns}
              data={recentInvoices}
              searchable={false}
            />
          ) : (
            <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
              <DescriptionIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.5 }} />
              <p>No invoices yet</p>
              <Button
                variant="outline"
                sx={{ mt: 2 }}
                onClick={() => navigate("/finance/invoices?action=create")}
              >
                Create Your First Invoice
              </Button>
            </Box>
          )}
        </CardContent>
      </Card>

      {/* Recent Payments */}
      <Card>
        <CardHeader>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div>
              <CardTitle>Recent Payments</CardTitle>
              <CardDescription>Latest payment transactions</CardDescription>
            </div>
            <Button variant="outline" size="sm" onClick={() => navigate("/finance/payments")}>
              View All <ArrowForwardIcon sx={{ ml: 1, height: 16, width: 16 }} />
            </Button>
          </Box>
        </CardHeader>
        <CardContent>
          {paymentsError ? (
            <ErrorState
              error={paymentsError}
              title="Failed to load payments"
              message="Unable to load recent payments. Please try again."
              sx={{ minHeight: '200px' }}
            />
          ) : recentPaymentsData && recentPaymentsData.length > 0 ? (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
              {recentPaymentsData.slice(0, 5).map((payment: PaymentRecord) => {
                const paymentAmount = Number(payment.amount) || 0;
                // Use students relation if available, or fall back
                const studentName = payment.students?.profiles?.full_name || "Unknown Student";
                const invoiceNumber = payment.invoices?.invoice_number || "N/A";
                const paymentMethod = payment.method || "unknown";
                const createdAt = payment.payment_date || payment.created_at || new Date().toISOString();

                return (
                  <Box
                    key={payment.id} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 1.5, border: 1, borderColor: 'divider', borderRadius: '8px' }}>
                    <Box sx={{ flex: 1 }}>
                      <Box component="p" sx={{ fontWeight: 500 }}>
                        {studentName}
                      </Box>
                      <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                        Invoice: {invoiceNumber} • {format(new Date(createdAt), "MMM d, yyyy")}
                      </Box>
                    </Box>
                    <Box sx={{ textAlign: 'right' }}>
                      <Box component="p" sx={{ fontWeight: 600, color: 'success.main' }}>
                        {formatCurrency(paymentAmount)}
                      </Box>
                      <Badge variant="outline" sx={{ mt: 0.5, textTransform: 'capitalize' }}>
                        {String(paymentMethod)}
                      </Badge>
                    </Box>
                  </Box>
                );
              })}
            </Box>
          ) : (
            <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
              <CreditCardIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.5 }} />
              <p>No payments yet</p>
            </Box>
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
          <Box sx={{ gridTemplateColumns: { lg: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 1.5 }}>
            <Button
              variant="outline"
              sx={{ height: 80, display: 'flex', flexDirection: 'column', gap: 1 }}
              onClick={() => navigate("/finance/invoices?action=create")}
            >
              <AddIcon sx={{ height: 20, width: 20 }} />
              <span>Create Invoice</span>
            </Button>
            <Button
              variant="outline"
              sx={{ height: 80, display: 'flex', flexDirection: 'column', gap: 1 }}
              onClick={() => navigate("/finance/payments?action=record")}
            >
              <CreditCardIcon sx={{ height: 20, width: 20 }} />
              <span>Record Payment</span>
            </Button>
            <Button
              variant="outline"
              sx={{ height: 80, display: 'flex', flexDirection: 'column', gap: 1 }}
              onClick={() => navigate("/finance/fee-profiles")}
            >
              <SettingsIcon sx={{ height: 20, width: 20 }} />
              <span>Fee Structure Setup</span>
            </Button>
            <Button
              variant="outline"
              sx={{ height: 80, display: 'flex', flexDirection: 'column', gap: 1 }}
              onClick={() => navigate("/finance/reports")}
            >
              <DownloadIcon sx={{ height: 20, width: 20 }} />
              <span>Download Report</span>
            </Button>
          </Box>
        </CardContent>
      </Card>
    </Box>
  );
}
