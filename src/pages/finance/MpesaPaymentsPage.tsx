/**
 * M-Pesa Payments Page
 * View and initiate M-Pesa payments
 */

import PaymentIcon from "@mui/icons-material/Payment";
import { ErrorState } from "@/components/shared/ErrorState";
import PhoneAndroidIcon from "@mui/icons-material/PhoneAndroid";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import PendingIcon from "@mui/icons-material/Pending";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { useInvoicePayments } from "@/hooks/useMpesa";
import { useSearchParams } from "react-router-dom";
import { format } from "date-fns";
import { useTranslation } from "react-i18next";

interface Payment { id: string; amount: number; status: string; method?: string; phone_number?: string; transaction_ref?: string; created_at: string; paid_at?: string }

export default function MpesaPaymentsPage() {
  const { t } = useTranslation('pages');
  const [searchParams] = useSearchParams();
  const invoiceId = searchParams.get("invoice") || undefined;
  const { data: payments, isLoading, error: paymentsError } = useInvoicePayments(invoiceId);

  if (isLoading) {
    return <div className="flex items-center justify-center min-h-[400px]"><CircularProgress className="h-8 w-8 animate-spin text-primary" /></div>;
  }


  // Error state
  if (error) {
    return (
      <ErrorState
        error={error}
        title="Failed to load"
        message="Please try again or contact support."
      />
    );
  }
  const typedPayments = (payments || []) as Payment[];
  const completed = typedPayments.filter(p => p.status === "completed" || p.status === "paid");
  const pending = typedPayments.filter(p => p.status === "pending");
  const totalAmount = completed.reduce((s, p) => s + (p.amount || 0), 0);

  const statusColors: Record<string, string> = { completed: "bg-green-100 text-green-800", paid: "bg-green-100 text-green-800", pending: "bg-yellow-100 text-yellow-800", failed: "bg-red-100 text-red-800" };

  return (
    <div className="space-y-6">
      <PageHeader title="M-Pesa Payments" description={invoiceId ? `Invoice: ${invoiceId}` : "View M-Pesa payments"} />

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total</CardTitle>
            <PaymentIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">{typedPayments.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Completed</CardTitle>
            <CheckCircleIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-green-600">{completed.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Pending</CardTitle>
            <PendingIcon className="h-4 w-4 text-yellow-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-yellow-600">{pending.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Amount</CardTitle>
            <PhoneAndroidIcon className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-purple-600">KES {totalAmount.toLocaleString()}</div></CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Payments</CardTitle><CardDescription>{typedPayments.length} payments</CardDescription></CardHeader>
        <CardContent>
          {typedPayments.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Phone</TableHead><TableHead className="text-right">Amount</TableHead><TableHead>Reference</TableHead><TableHead className="text-center">Status</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedPayments.slice(0, 20).map((p) => (
                  <TableRow key={p.id}>
                    <TableCell>{format(new Date(p.created_at), "MMM d, h:mm a")}</TableCell>
                    <TableCell>{p.phone_number || "-"}</TableCell>
                    <TableCell className="text-right font-medium">KES {p.amount.toLocaleString()}</TableCell>
                    <TableCell className="font-mono text-xs">{p.transaction_ref || "-"}</TableCell>
                    <TableCell className="text-center"><Badge className={statusColors[p.status] || ""}>{p.status}</Badge></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<div className="text-center py-12 text-muted-foreground"><PaymentIcon className="h-12 w-12 mx-auto mb-4 opacity-20" /><p>No payments</p></div>)}
        </CardContent>
      </Card>
    </div>
  );
}
