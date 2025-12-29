import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { CreditCard, Download, AlertCircle, CheckCircle, Loader2 } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { format } from "date-fns";

interface FeeStatusProps {
  studentId: string;
}

interface FeeBreakdown {
  term: string;
  amount: number;
  paid: number;
  status: string;
  dueDate: string;
  paymentDate: string | null;
}

interface Payment {
  date: string;
  amount: number;
  method: string;
  reference: string;
  status: string;
}

export function FeeStatus({ studentId }: FeeStatusProps) {
  // Fetch real fee data from Supabase
  const { data, isLoading, error } = useQuery({
    queryKey: ["student-fee-status", studentId],
    queryFn: async () => {
      if (!studentId) return null;

      // Fetch invoices for student
      const { data: invoices, error: invoiceError } = await supabase
        .from("invoices")
        .select(`
          id,
          total_amount,
          amount_paid,
          balance,
          status,
          due_date,
          issue_date,
          terms (
            name
          )
        `)
        .eq("student_id", studentId)
        .order("due_date", { ascending: true });

      if (invoiceError) throw invoiceError;

      // Fetch payments for student
      const { data: payments, error: paymentError } = await supabase
        .from("payments")
        .select(`
          amount,
          payment_date,
          payment_method,
          payment_reference,
          status
        `)
        .eq("student_id", studentId)
        .order("payment_date", { ascending: false })
        .limit(5);

      if (paymentError) throw paymentError;

      // Calculate summary
      const totalFees = (invoices || []).reduce((sum, inv) => sum + Number(inv.total_amount || 0), 0);
      const paidFees = (invoices || []).reduce((sum, inv) => sum + Number(inv.amount_paid || 0), 0);
      const pendingFees = totalFees - paidFees;
      const paymentPercentage = totalFees > 0 ? Math.round((paidFees / totalFees) * 100) : 0;

      // Build fee breakdown
      const feeBreakdown: FeeBreakdown[] = (invoices || []).map(inv => ({
        term: (inv.terms as { name: string } | null)?.name || "Term Payment",
        amount: Number(inv.total_amount || 0),
        paid: Number(inv.amount_paid || 0),
        status: inv.status === "paid" ? "Paid" : inv.status === "partially_paid" ? "Partial" : "Pending",
        dueDate: inv.due_date ? format(new Date(inv.due_date), "yyyy-MM-dd") : "N/A",
        paymentDate: inv.status === "paid" ? format(new Date(inv.issue_date), "yyyy-MM-dd") : null,
      }));

      // Build recent payments
      const recentPayments: Payment[] = (payments || []).map(p => ({
        date: p.payment_date ? format(new Date(p.payment_date), "yyyy-MM-dd") : "N/A",
        amount: Number(p.amount || 0),
        method: p.payment_method || "Unknown",
        reference: p.payment_reference || "N/A",
        status: p.status === "completed" ? "Completed" : p.status,
      }));

      return {
        feeSummary: { totalFees, paidFees, pendingFees, paymentPercentage },
        feeBreakdown,
        recentPayments,
      };
    },
    enabled: !!studentId,
  });

  const feeSummary = data?.feeSummary || { totalFees: 0, paidFees: 0, pendingFees: 0, paymentPercentage: 0 };
  const feeBreakdown = data?.feeBreakdown || [];
  const recentPayments = data?.recentPayments || [];

  const getStatusColor = (status: string) => {
    switch (status) {
      case "Paid":
        return "default";
      case "Partial":
        return "secondary";
      case "Pending":
        return "destructive";
      default:
        return "outline";
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "Paid":
        return <CheckCircle className="h-4 w-4 text-green-500" />;
      case "Partial":
        return <AlertCircle className="h-4 w-4 text-yellow-500" />;
      case "Pending":
        return <AlertCircle className="h-4 w-4 text-red-500" />;
      default:
        return null;
    }
  };

  if (isLoading) {
    return (
      <div className="py-12 flex justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (error) {
    return (
      <Card>
        <CardContent className="py-12 text-center text-muted-foreground">
          <AlertCircle className="mx-auto h-8 w-8 mb-2" />
          <p>Unable to load fee information</p>
        </CardContent>
      </Card>
    );
  }
  return (
    <div className="space-y-6">
      {/* Fee Summary */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center gap-2">
              <CreditCard className="h-4 w-4 text-primary" />
              <p className="text-sm text-muted-foreground">Total Fees</p>
            </div>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">KES {feeSummary.totalFees.toLocaleString()}</p>
            <p className="text-xs text-muted-foreground">Annual amount</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center gap-2">
              <CheckCircle className="h-4 w-4 text-success" />
              <p className="text-sm text-muted-foreground">Paid</p>
            </div>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-success">KES {feeSummary.paidFees.toLocaleString()}</p>
            <p className="text-xs text-muted-foreground">{feeSummary.paymentPercentage}% paid</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 text-warning" />
              <p className="text-sm text-muted-foreground">Pending</p>
            </div>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-warning">KES {feeSummary.pendingFees.toLocaleString()}</p>
            <p className="text-xs text-muted-foreground">Outstanding</p>
          </CardContent>
        </Card>
      </div>

      {/* Payment Progress */}
      <Card>
        <CardHeader>
          <CardTitle>Payment Progress</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="flex justify-between text-sm">
              <span>Overall Progress</span>
              <span>{feeSummary.paymentPercentage}%</span>
            </div>
            <Progress value={feeSummary.paymentPercentage} className="h-3" />
            <div className="flex justify-between text-xs text-muted-foreground">
              <span>KES {feeSummary.paidFees.toLocaleString()} paid</span>
              <span>KES {feeSummary.totalFees.toLocaleString()} total</span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Fee Breakdown */}
      <Card>
        <CardHeader>
          <CardTitle>Fee Breakdown by Term</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Term</TableHead>
                <TableHead>Amount</TableHead>
                <TableHead>Paid</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Due Date</TableHead>
                <TableHead>Payment Date</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {feeBreakdown.map((fee, index) => (
                <TableRow key={index}>
                  <TableCell className="font-medium">{fee.term}</TableCell>
                  <TableCell>KES {fee.amount.toLocaleString()}</TableCell>
                  <TableCell>KES {fee.paid.toLocaleString()}</TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      {getStatusIcon(fee.status)}
                      <Badge variant={getStatusColor(fee.status)}>
                        {fee.status}
                      </Badge>
                    </div>
                  </TableCell>
                  <TableCell>{fee.dueDate}</TableCell>
                  <TableCell>{fee.paymentDate || "Not paid"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Recent Payments */}
      <Card>
        <CardHeader>
          <CardTitle>Recent Payments</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {recentPayments.map((payment, index) => (
              <div key={index} className="flex items-center justify-between p-4 border rounded-lg">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-full bg-green-100 flex items-center justify-center">
                    <CheckCircle className="h-5 w-5 text-green-600" />
                  </div>
                  <div>
                    <p className="font-medium">KES {payment.amount.toLocaleString()}</p>
                    <p className="text-sm text-muted-foreground">
                      {payment.method} • {payment.reference}
                    </p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-sm text-muted-foreground">{payment.date}</p>
                  <Badge variant="default">{payment.status}</Badge>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Actions */}
      <Card>
        <CardHeader>
          <CardTitle>Quick Actions</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex gap-4">
            <Button>
              <CreditCard className="h-4 w-4 mr-2" />
              Make Payment
            </Button>
            <Button variant="outline">
              <Download className="h-4 w-4 mr-2" />
              Download Statement
            </Button>
            <Button variant="outline">
              <Download className="h-4 w-4 mr-2" />
              Download Receipt
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
