/**
 * Finance Dashboard
 * Comprehensive finance dashboard for fee management and collections
 * Matches specification: Metrics, recent invoices, and quick actions
 */

import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/shared/PageHeader";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { ErrorState } from "@/components/shared/ErrorState";
import { DataTable } from "@/components/table/DataTable";
import { useAuth } from "@/contexts/AuthContext";
import { useFeeStats, useRecentInvoices, useRecentPayments } from "@/hooks/useFees";
import { supabase } from "@/integrations/supabase/client";
import { formatCurrency } from "@/lib/utils";
import { format } from "date-fns";
import {
  DollarSign,
  AlertCircle,
  CheckCircle,
  FileText,
  Plus,
  CreditCard,
  Settings,
  Download,
  ArrowRight,
} from "lucide-react";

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

export default function FinanceDashboard() {
  const navigate = useNavigate();
  const { profile } = useAuth();

  // Fetch fee statistics
  const { data: feeStats, isLoading: statsLoading, error: statsError } = useFeeStats();

  // Get current term to filter by "this term"
  const { data: currentTerm, error: termError } = useQuery({
    queryKey: ["current-term", profile?.school_id],
    queryFn: async () => {
      if (!profile?.school_id) return null;

      const { data } = await supabase
        .from("terms")
        .select("id, name, start_date, end_date")
        .eq("school_id", profile.school_id)
        .eq("is_current", true)
        .maybeSingle();

      return data;
    },
    enabled: !!profile?.school_id,
  });

  // Get total revenue for this term
  const { data: termRevenue } = useQuery({
    queryKey: ["term-revenue", currentTerm?.id, profile?.tenant_id],
    queryFn: async () => {
      if (!currentTerm?.id || !profile?.tenant_id) return 0;

      const { data: invoices } = await supabase
        .from("invoices")
        .select("paid_amount")
        .eq("tenant_id", profile.tenant_id)
        .eq("term_id", currentTerm.id)
        .eq("status", "paid");

      return invoices?.reduce((sum, inv) => sum + (Number(inv.paid_amount) || 0), 0) || 0;
    },
    enabled: !!currentTerm?.id && !!profile?.tenant_id,
  });

  // Get overdue invoices
  const { data: overdueData } = useQuery({
    queryKey: ["overdue-invoices", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return { count: 0, total: 0 };

      try {
        const today = new Date().toISOString().split("T")[0];
        // Query invoices that are overdue (due_date < today and not fully paid)
        const { data: invoices, error } = await supabase
          .from("invoices")
          .select("id, total_amount, paid_amount, due_date")
          .eq("tenant_id", profile.tenant_id)
          .lt("due_date", today)
          .neq("status", "paid");

        if (error) {
          // If query fails, return empty result
          if (error.code === "PGRST116" || error.code === "42P01" || error.code === "P0001") {
            return { count: 0, total: 0 };
          }
          throw error;
        }

        // Calculate balance and filter for invoices with balance > 0 (overdue)
        const overdueInvoices = invoices?.filter(inv => {
          const balance = (Number(inv.total_amount) || 0) - (Number(inv.paid_amount) || 0);
          return balance > 0;
        }) || [];

        const total = overdueInvoices.reduce((sum, inv) => {
          const balance = (Number(inv.total_amount) || 0) - (Number(inv.paid_amount) || 0);
          return sum + balance;
        }, 0);

        return {
          count: overdueInvoices.length,
          total,
        };
      } catch (error) {
        // Return empty result on any error
        return { count: 0, total: 0 };
      }
    },
    enabled: !!profile?.tenant_id,
  });

  // Get payments this week
  const { data: weeklyPayments } = useQuery({
    queryKey: ["weekly-payments", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return { count: 0, amount: 0 };

      const oneWeekAgo = new Date();
      oneWeekAgo.setDate(oneWeekAgo.getDate() - 7);

      const { data: payments } = await supabase
        .from("payments")
        .select("id, amount")
        .eq("tenant_id", profile.tenant_id)
        .eq("status", "completed")
        .gte("created_at", oneWeekAgo.toISOString());

      const amount = payments?.reduce((sum, p) => sum + (Number(p.amount) || 0), 0) || 0;
      return {
        count: payments?.length || 0,
        amount,
      };
    },
    enabled: !!profile?.tenant_id,
  });

  // Get recent invoices and payments
  const { data: recentInvoicesData, isLoading: invoicesLoading, error: invoicesError } = useRecentInvoices(10);
  const { data: recentPaymentsData, isLoading: paymentsLoading, error: paymentsError } = useRecentPayments(10);

  // Transform recent invoices to match InvoiceRow format
  const recentInvoices: InvoiceRow[] = recentInvoicesData?.map((inv) => {
    const totalAmount = Number(inv.total_amount) || 0;
    const paidAmount = Number(inv.paid_amount) || 0;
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

  // Check for critical errors
  const criticalError = statsError || termError;

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <LoadingSpinner />
      </div>
    );
  }

  if (criticalError) {
    return (
      <ErrorState
        error={criticalError}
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
          onClick={() => navigate(`/invoice/${row.original.id}`)}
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
              Total Revenue {currentTerm ? `(${currentTerm.name})` : "(This Term)"}
            </CardTitle>
            <DollarSign className="h-5 w-5 text-success" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {formatCurrency(termRevenue || feeStats?.totalCollected || 0)}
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
            <AlertCircle className="h-5 w-5 text-destructive" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {formatCurrency(feeStats?.totalPending || 0)}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Total unpaid across all invoices
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Overdue Invoices
            </CardTitle>
            <AlertCircle className="h-5 w-5 text-destructive" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{overdueData?.count || 0}</div>
            <p className="text-xs text-muted-foreground mt-1">
              {formatCurrency(overdueData?.total || 0)} past due date
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Payments This Week
            </CardTitle>
            <CheckCircle className="h-5 w-5 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {formatCurrency(weeklyPayments?.amount || 0)}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              {weeklyPayments?.count || 0} payment{weeklyPayments?.count !== 1 ? "s" : ""}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Additional Stats Row */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-medium">Invoices Sent</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{feeStats?.totalInvoices || 0}</div>
            <div className="flex items-center gap-4 mt-2 text-sm">
              <span className="text-muted-foreground">
                Paid: <span className="font-medium text-success">{feeStats?.paidCount || 0}</span>
              </span>
              <span className="text-muted-foreground">
                Pending: <span className="font-medium text-warning">{feeStats?.pendingCount || 0}</span>
              </span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-medium">Collection Rate</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{collectionRate.toFixed(1)}%</div>
            <p className="text-xs text-muted-foreground mt-1">
              {formatCurrency(feeStats?.totalCollected || 0)} of {formatCurrency(feeStats?.totalInvoiced || 0)}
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
              View All <ArrowRight className="ml-2 h-4 w-4" />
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
              searchable={true}
              searchPlaceholder="Search by student name..."
            />
          ) : (
            <div className="text-center py-8 text-muted-foreground">
              <FileText className="h-12 w-12 mx-auto mb-4 opacity-50" />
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
              View All <ArrowRight className="ml-2 h-4 w-4" />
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
              {recentPaymentsData.slice(0, 5).map((payment: PaymentWithDetails) => {
                const paymentAmount = Number(payment.amount) || 0;
                const studentName = payment.invoices?.students?.profiles?.full_name || "Unknown Student";
                const invoiceNumber = payment.invoices?.invoice_number || "N/A";
                const paymentMethod = payment.method || "unknown";
                const createdAt = payment.created_at || new Date().toISOString();
                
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
              <CreditCard className="h-12 w-12 mx-auto mb-4 opacity-50" />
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
              <Plus className="h-5 w-5" />
              <span>Create Invoice</span>
            </Button>
            <Button
              variant="outline"
              className="h-20 flex flex-col gap-2"
              onClick={() => navigate("/finance/payments?action=record")}
            >
              <CreditCard className="h-5 w-5" />
              <span>Record Payment</span>
            </Button>
            <Button
              variant="outline"
              className="h-20 flex flex-col gap-2"
              onClick={() => navigate("/finance/fee-structures")}
            >
              <Settings className="h-5 w-5" />
              <span>Fee Structure Setup</span>
            </Button>
            <Button
              variant="outline"
              className="h-20 flex flex-col gap-2"
              onClick={() => navigate("/finance/reports")}
            >
              <Download className="h-5 w-5" />
              <span>Download Report</span>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
