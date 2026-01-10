/**
 * Subscription Billing
 * View and manage subscription invoices and payments
 */

import CardMembershipIcon from "@mui/icons-material/CardMembership";
import { ErrorState } from "@/components/shared/ErrorState";
import ReceiptIcon from "@mui/icons-material/Receipt";
import PaymentIcon from "@mui/icons-material/Payment";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useSubscriptionBilling } from "@/hooks/useSubscriptionBilling";
import { format } from "date-fns";
import { useTranslation } from "react-i18next";

interface SubscriptionInvoice { id: string; amount: number; status: string; billing_period_start?: string; billing_period_end?: string; created_at: string; due_date?: string; }
interface Payment { id: string; amount: number; status: string; payment_method?: string; created_at: string; }

export default function SubscriptionBillingPage() {
  const { t } = useTranslation('pages');
  const { subscription, invoices, payments, isLoadingSubscription, isLoadingInvoices, isLoadingPayments, error } = useSubscriptionBilling();

  const isLoading = isLoadingSubscription || isLoadingInvoices || isLoadingPayments;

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
  const typedInvoices = (invoices || []) as SubscriptionInvoice[];
  const typedPayments = (payments || []) as Payment[];
  const paid = typedInvoices.filter(i => i.status === "paid");
  const pending = typedInvoices.filter(i => i.status === "pending");
  const totalRevenue = paid.reduce((s, i) => s + i.amount, 0);

  const statusColors: Record<string, string> = { paid: "bg-green-100 text-green-800", pending: "bg-yellow-100 text-yellow-800", overdue: "bg-red-100 text-red-800", cancelled: "bg-gray-100 text-gray-800", completed: "bg-green-100 text-green-800", failed: "bg-red-100 text-red-800" };

  return (
    <div className="space-y-6">
      <PageHeader title="Subscription Billing" description="View invoices and payment history" />

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Subscription</CardTitle>
            <CardMembershipIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">{subscription?.status || "No Plan"}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Invoices</CardTitle>
            <ReceiptIcon className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-purple-600">{typedInvoices.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Pending</CardTitle>
            <PaymentIcon className="h-4 w-4 text-orange-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-orange-600">{pending.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Paid</CardTitle>
            <CheckCircleIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-green-600">${totalRevenue.toLocaleString()}</div></CardContent>
        </Card>
      </div>

      <Tabs defaultValue="invoices" className="space-y-4">
        <TabsList><TabsTrigger value="invoices">Invoices</TabsTrigger><TabsTrigger value="payments">Payments</TabsTrigger></TabsList>

        <TabsContent value="invoices">
          <Card>
            <CardHeader><CardTitle>Invoices</CardTitle><CardDescription>{typedInvoices.length} invoices</CardDescription></CardHeader>
            <CardContent>
              {typedInvoices.length > 0 ? (
                <Table>
                  <TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Period</TableHead><TableHead className="text-right">Amount</TableHead><TableHead>Due</TableHead><TableHead className="text-center">Status</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedInvoices.slice(0, 20).map((inv) => (
                      <TableRow key={inv.id}>
                        <TableCell>{format(new Date(inv.created_at), "MMM d, yyyy")}</TableCell>
                        <TableCell>{inv.billing_period_start && inv.billing_period_end ? `${format(new Date(inv.billing_period_start), "MMM d")} - ${format(new Date(inv.billing_period_end), "MMM d")}` : "-"}</TableCell>
                        <TableCell className="text-right font-bold">${inv.amount.toLocaleString()}</TableCell>
                        <TableCell>{inv.due_date ? format(new Date(inv.due_date), "MMM d, yyyy") : "-"}</TableCell>
                        <TableCell className="text-center"><Badge className={statusColors[inv.status] || ""}>{inv.status}</Badge></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (<div className="text-center py-12 text-muted-foreground"><ReceiptIcon className="h-12 w-12 mx-auto mb-4 opacity-20" /><p>No invoices</p></div>)}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="payments">
          <Card>
            <CardHeader><CardTitle>Payments</CardTitle><CardDescription>{typedPayments.length} payments</CardDescription></CardHeader>
            <CardContent>
              {typedPayments.length > 0 ? (
                <Table>
                  <TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Method</TableHead><TableHead className="text-right">Amount</TableHead><TableHead className="text-center">Status</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedPayments.slice(0, 20).map((pay) => (
                      <TableRow key={pay.id}>
                        <TableCell>{format(new Date(pay.created_at), "MMM d, yyyy HH:mm")}</TableCell>
                        <TableCell><Badge variant="outline">{pay.payment_method || "Unknown"}</Badge></TableCell>
                        <TableCell className="text-right font-bold">${pay.amount.toLocaleString()}</TableCell>
                        <TableCell className="text-center"><Badge className={statusColors[pay.status] || ""}>{pay.status}</Badge></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (<div className="text-center py-12 text-muted-foreground"><PaymentIcon className="h-12 w-12 mx-auto mb-4 opacity-20" /><p>No payments</p></div>)}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
