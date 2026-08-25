/**
 * Subscription Billing
 * View and manage subscription invoices and payments
 */

import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import ReceiptIcon from "@mui/icons-material/Receipt";
import PaymentIcon from "@mui/icons-material/Payment";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { ErrorState } from "@/components/shared/ErrorState";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { UpgradeRequestDialog } from "@/components/settings/UpgradeRequestDialog";
import { useSubscriptionBilling } from "@/hooks/useSubscriptionBilling";
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { format } from "date-fns";
import { formatCalendarDate } from "@/lib/calendar-date";
import { subscriptionSettlementTimestamp } from "@/lib/subscription-payment-date";
import {
  formatStoredFeeMoney,
} from "@/lib/fee-currency";
import { formatBillingAmounts } from "@/lib/billing-currency";

import Box from "@mui/material/Box";

interface SubscriptionInvoice { id: string; amount: string | number; currency: string; status: string; billing_period_start?: string; billing_period_end?: string; created_at?: string; due_date?: string; }
interface Payment { id: string; invoice_id?: string | null; amount: string | number; currency: string; status: string; method?: string; processed_at?: string | null; created_at: string; }

export default function SubscriptionBillingPage() {
  const {
    invoices,
    payments,
    summary,
    paymentTotal,
    isLoading,
    error,
    retry,
    hasMoreInvoices,
    hasMorePayments,
    loadMoreInvoices,
    loadMorePayments,
    isLoadingMoreInvoices,
    isLoadingMorePayments,
  } = useSubscriptionBilling();

  // R6-29: the quota-block "Upgrade Plan" CTA deep-links here as
  // /finance/subscription-billing?upgrade=true (forwarded through the
  // /settings/billing alias). Honour that param by auto-surfacing the upgrade
  // flow on mount, then strip it so a refresh/back doesn't re-open the dialog.
  const [searchParams, setSearchParams] = useSearchParams();
  const [upgradeOpen, setUpgradeOpen] = useState(false);

  useEffect(() => {
    if (searchParams.get("upgrade") === "true") {
      setUpgradeOpen(true);
      const next = new URLSearchParams(searchParams);
      next.delete("upgrade");
      setSearchParams(next, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  if (isLoading) {
    return <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}><CircularProgress size={32} sx={{ color: 'primary.main' }} /></Box>;
  }

  if (error) {
    return (
      <ErrorState
        error={error}
        title="Billing data unavailable"
        message="Invoices and payments could not be loaded completely. Retry before relying on these totals."
        retry={retry}
      />
    );
  }

  const typedInvoices = (invoices || []) as SubscriptionInvoice[];
  const typedPayments = (payments || []) as Payment[];
  const formattedTotalRevenue = formatBillingAmounts(
    summary?.amountsByCurrency,
    "totalRevenue",
  );

  const statusColors: Record<string, "default" | "secondary" | "destructive" | "outline" | "success" | "warning"> = { paid: "success", pending: "warning", overdue: "destructive", cancelled: "outline", completed: "success", failed: "destructive" };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 2, flexWrap: 'wrap' }}>
        <PageHeader title="Subscription Billing" description="View invoices and payment history" />
        <Button
          onClick={() => setUpgradeOpen(true)}
          sx={{ display: 'flex', alignItems: 'center', gap: 1, flexShrink: 0 }}
        >
          <TrendingUpIcon sx={{ height: 16, width: 16 }} />
          Upgrade Plan
        </Button>
      </Box>

      <UpgradeRequestDialog
        open={upgradeOpen}
        onOpenChange={setUpgradeOpen}
        currentPlan={null}
      />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Invoices</CardTitle>
            <ReceiptIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>{summary?.totalInvoices ?? "—"}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Pending</CardTitle>
            <PaymentIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'orange.600' }}>{summary?.pendingInvoices ?? "—"}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Paid</CardTitle>
            <CheckCircleIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{formattedTotalRevenue}</Box></CardContent>
        </Card>
      </Box>

      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Tabs defaultValue="invoices">
        <TabsList><TabsTrigger value="invoices">Invoices</TabsTrigger><TabsTrigger value="payments">Payments</TabsTrigger></TabsList>

        <TabsContent value="invoices">
          <Card>
            <CardHeader><CardTitle>Invoices</CardTitle><CardDescription>Showing {typedInvoices.length} of {summary?.totalInvoices ?? "—"} invoices</CardDescription></CardHeader>
            <CardContent>
              {typedInvoices.length > 0 ? (
                <Table>
                  <TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Period</TableHead><TableHead sx={{ textAlign: 'right' }}>Amount</TableHead><TableHead>Due</TableHead><TableHead sx={{ textAlign: 'center' }}>Status</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedInvoices.map((inv) => (
                      <TableRow key={inv.id}>
                        <TableCell>{inv.created_at ? format(new Date(inv.created_at), "MMM d, yyyy") : "-"}</TableCell>
                        <TableCell>{inv.billing_period_start && inv.billing_period_end ? `${formatCalendarDate(inv.billing_period_start, "MMM d")} - ${formatCalendarDate(inv.billing_period_end, "MMM d")}` : "-"}</TableCell>
                        {/* INV-MONEY-001: subscription currency is per invoice,
                            so its stored amount must carry that row's unit. */}
                        <TableCell sx={{ textAlign: 'right', fontWeight: 700 }}>{formatStoredFeeMoney(inv.amount, inv.currency)}</TableCell>
                        {/* billing_period_* and due_date are @db.Date calendar
                            days; created_at above is a real @db.Timestamptz
                            instant and stays on local-time formatting. */}
                        <TableCell>{formatCalendarDate(inv.due_date) ?? "-"}</TableCell>
                        <TableCell sx={{ textAlign: 'center' }}><Badge variant={statusColors[inv.status] || "outline"}>{inv.status}</Badge></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (<Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}><ReceiptIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} /><p>No invoices</p></Box>)}
              {hasMoreInvoices && (
                <Button variant="outline" onClick={() => { void loadMoreInvoices(); }} disabled={isLoadingMoreInvoices} sx={{ mt: 2 }}>
                  {isLoadingMoreInvoices ? "Loading older invoices..." : "Load older invoices"}
                </Button>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="payments">
          <Card>
            <CardHeader><CardTitle>Payments</CardTitle><CardDescription>Showing {typedPayments.length} of {paymentTotal ?? "—"} payments</CardDescription></CardHeader>
            <CardContent>
              {typedPayments.length > 0 ? (
                <Table>
                  <TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Method</TableHead><TableHead sx={{ textAlign: 'right' }}>Amount</TableHead><TableHead sx={{ textAlign: 'center' }}>Status</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedPayments.map((pay) => {
                      const settledAt = subscriptionSettlementTimestamp(pay);
                      return <TableRow key={pay.id}>
                        <TableCell>{settledAt ? format(new Date(settledAt), "MMM d, yyyy HH:mm") : "-"}</TableCell>
                        <TableCell><Badge variant="outline">{pay.method || "Unknown"}</Badge></TableCell>
                        {/* INV-MONEY-001: payments may differ from another
                            invoice row; render the payment's own denomination. */}
                        <TableCell sx={{ textAlign: 'right', fontWeight: 700 }}>{formatStoredFeeMoney(pay.amount, pay.currency)}</TableCell>
                        <TableCell sx={{ textAlign: 'center' }}><Badge variant={statusColors[pay.status] || "outline"}>{pay.status}</Badge></TableCell>
                      </TableRow>
                    })}
                  </TableBody>
                </Table>
              ) : (<Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}><PaymentIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} /><p>No payments</p></Box>)}
              {hasMorePayments && (
                <Button variant="outline" onClick={() => { void loadMorePayments(); }} disabled={isLoadingMorePayments} sx={{ mt: 2 }}>
                  {isLoadingMorePayments ? "Loading older payments..." : "Load older payments"}
                </Button>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
      </Box>
    </Box>
  );
}
