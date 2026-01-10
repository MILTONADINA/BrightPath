import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CreditCardIcon from "@mui/icons-material/CreditCard";
import DownloadIcon from "@mui/icons-material/Download";
import ErrorIcon from "@mui/icons-material/Error";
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
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { formatCurrency } from "@/lib/utils";

interface FeeStatusProps {
  studentId: string;
}

export function FeeStatus({ studentId }: FeeStatusProps) {
  // Fetch Invoices
  const { data: invoices = [] } = useQuery({
    queryKey: ["student-invoices-status", studentId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("invoices")
        .select("*")
        .eq("student_id", studentId)
        .order("due_date", { ascending: false });

      if (error) throw error;
      return data;
    },
    enabled: !!studentId,
  });

  // Fetch Payments
  const { data: payments = [] } = useQuery({
    queryKey: ["student-payments-status", studentId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("payments")
        .select("*")
        .eq("student_id", studentId)
        .order("payment_date", { ascending: false })
        .limit(5);

      if (error) throw error;
      return data;
    },
    enabled: !!studentId,
  });

  const totalFees = invoices.reduce((sum, inv) => sum + Number(inv.total_amount), 0);
  const paidFees = invoices.reduce((sum, inv) => sum + Number(inv.paid_amount), 0);
  const pendingFees = invoices.reduce((sum, inv) => sum + Number(inv.balance), 0);
  const paymentPercentage = totalFees > 0 ? Math.round((paidFees / totalFees) * 100) : 0;

  const getStatusColor = (status: string) => {
    switch (status) {
      case "paid": return "default";
      case "partial": return "secondary";
      case "pending": return "destructive";
      default: return "outline";
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "paid": return <CheckCircleIcon className="h-4 w-4 text-green-500" />;
      case "partial": return <ErrorIcon className="h-4 w-4 text-yellow-500" />;
      case "pending": return <ErrorIcon className="h-4 w-4 text-red-500" />;
      default: return null;
    }
  };

  return (
    <div className="space-y-6">
      {/* Fee Summary */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center gap-2">
              <CreditCardIcon className="h-4 w-4 text-primary" />
              <p className="text-sm text-muted-foreground">Total Fees</p>
            </div>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{formatCurrency(totalFees)}</p>
            <p className="text-xs text-muted-foreground">Annual amount</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center gap-2">
              <CheckCircleIcon className="h-4 w-4 text-success" />
              <p className="text-sm text-muted-foreground">Paid</p>
            </div>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-success">{formatCurrency(paidFees)}</p>
            <p className="text-xs text-muted-foreground">{paymentPercentage}% paid</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center gap-2">
              <ErrorIcon className="h-4 w-4 text-warning" />
              <p className="text-sm text-muted-foreground">Pending</p>
            </div>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-warning">{formatCurrency(pendingFees)}</p>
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
              <span>{paymentPercentage}%</span>
            </div>
            <Progress value={paymentPercentage} className="h-3" />
            <div className="flex justify-between text-xs text-muted-foreground">
              <span>{formatCurrency(paidFees)} paid</span>
              <span>{formatCurrency(totalFees)} total</span>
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
          {invoices.length === 0 ? (
             <div className="text-center py-4 text-muted-foreground">No fee records found</div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Invoice</TableHead>
                  <TableHead>Amount</TableHead>
                  <TableHead>Paid</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Due Date</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {invoices.map((inv) => (
                  <TableRow key={inv.id}>
                    <TableCell className="font-medium">{inv.invoice_number}</TableCell>
                    <TableCell>{formatCurrency(inv.total_amount)}</TableCell>
                    <TableCell>{formatCurrency(inv.paid_amount)}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        {getStatusIcon(inv.status)}
                        <Badge variant={getStatusColor(inv.status)}>
                          {inv.status}
                        </Badge>
                      </div>
                    </TableCell>
                    <TableCell>{new Date(inv.due_date).toLocaleDateString()}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Recent Payments */}
      <Card>
        <CardHeader>
          <CardTitle>Recent Payments</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {payments.length === 0 ? (
               <div className="text-center py-4 text-muted-foreground">No recent payments</div>
            ) : (
              payments.map((payment) => (
                <div key={payment.id} className="flex items-center justify-between p-4 border rounded-lg">
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 rounded-full bg-green-100 flex items-center justify-center">
                      <CheckCircleIcon className="h-5 w-5 text-green-600" />
                    </div>
                    <div>
                      <p className="font-medium">{formatCurrency(payment.amount)}</p>
                      <p className="text-sm text-muted-foreground">
                        {payment.payment_method} • {payment.transaction_reference || "N/A"}
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-sm text-muted-foreground">{new Date(payment.payment_date).toLocaleDateString()}</p>
                    <Badge variant="default">{payment.status}</Badge>
                  </div>
                </div>
              ))
            )}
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
              <CreditCardIcon className="h-4 w-4 mr-2" />
              Make Payment
            </Button>
            <Button variant="outline">
              <DownloadIcon className="h-4 w-4 mr-2" />
              Download Statement
            </Button>
            <Button variant="outline">
              <DownloadIcon className="h-4 w-4 mr-2" />
              Download Receipt
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
