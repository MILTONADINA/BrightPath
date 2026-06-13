/**
 * Subscription Billing
 * View and manage subscription invoices and payments
 */

import CardMembershipIcon from "@mui/icons-material/CardMembership";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import { ErrorState } from "@/components/shared/ErrorState";
import ReceiptIcon from "@mui/icons-material/Receipt";
import PaymentIcon from "@mui/icons-material/Payment";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { UpgradeRequestDialog } from "@/components/settings/UpgradeRequestDialog";
import { useSubscriptionBilling } from "@/hooks/useSubscriptionBilling";
import type { PlanInstance } from "@/types/common";
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { format } from "date-fns";

import Box from "@mui/material/Box";

interface SubscriptionInvoice { id: string; amount: number; status: string; billing_period_start?: string; billing_period_end?: string; created_at: string; due_date?: string; }
interface Payment { id: string; amount: number; status: string; payment_method?: string; created_at: string; }

export default function SubscriptionBillingPage() {
  const { subscription, invoices, payments, isLoadingSubscription, isLoadingInvoices, isLoadingPayments, error } = useSubscriptionBilling();

  const isLoading = isLoadingSubscription || isLoadingInvoices || isLoadingPayments;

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
        currentPlan={(subscription as PlanInstance | null) ?? null}
      />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Subscription</CardTitle>
            <CardMembershipIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{subscription?.status || "No Plan"}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Invoices</CardTitle>
            <ReceiptIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>{typedInvoices.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Pending</CardTitle>
            <PaymentIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'orange.600' }}>{pending.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Paid</CardTitle>
            <CheckCircleIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>${totalRevenue.toLocaleString()}</Box></CardContent>
        </Card>
      </Box>

      <Tabs defaultValue="invoices" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <TabsList><TabsTrigger value="invoices">Invoices</TabsTrigger><TabsTrigger value="payments">Payments</TabsTrigger></TabsList>

        <TabsContent value="invoices">
          <Card>
            <CardHeader><CardTitle>Invoices</CardTitle><CardDescription>{typedInvoices.length} invoices</CardDescription></CardHeader>
            <CardContent>
              {typedInvoices.length > 0 ? (
                <Table>
                  <TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Period</TableHead><TableHead sx={{ textAlign: 'right' }}>Amount</TableHead><TableHead>Due</TableHead><TableHead sx={{ textAlign: 'center' }}>Status</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedInvoices.slice(0, 20).map((inv) => (
                      <TableRow key={inv.id}>
                        <TableCell>{format(new Date(inv.created_at), "MMM d, yyyy")}</TableCell>
                        <TableCell>{inv.billing_period_start && inv.billing_period_end ? `${format(new Date(inv.billing_period_start), "MMM d")} - ${format(new Date(inv.billing_period_end), "MMM d")}` : "-"}</TableCell>
                        <TableCell sx={{ textAlign: 'right', fontWeight: 700 }}>${inv.amount.toLocaleString()}</TableCell>
                        <TableCell>{inv.due_date ? format(new Date(inv.due_date), "MMM d, yyyy") : "-"}</TableCell>
                        <TableCell sx={{ textAlign: 'center' }}><Badge variant={statusColors[inv.status] || "outline"}>{inv.status}</Badge></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (<Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}><ReceiptIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} /><p>No invoices</p></Box>)}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="payments">
          <Card>
            <CardHeader><CardTitle>Payments</CardTitle><CardDescription>{typedPayments.length} payments</CardDescription></CardHeader>
            <CardContent>
              {typedPayments.length > 0 ? (
                <Table>
                  <TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Method</TableHead><TableHead sx={{ textAlign: 'right' }}>Amount</TableHead><TableHead sx={{ textAlign: 'center' }}>Status</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedPayments.slice(0, 20).map((pay) => (
                      <TableRow key={pay.id}>
                        <TableCell>{format(new Date(pay.created_at), "MMM d, yyyy HH:mm")}</TableCell>
                        <TableCell><Badge variant="outline">{pay.payment_method || "Unknown"}</Badge></TableCell>
                        <TableCell sx={{ textAlign: 'right', fontWeight: 700 }}>${pay.amount.toLocaleString()}</TableCell>
                        <TableCell sx={{ textAlign: 'center' }}><Badge variant={statusColors[pay.status] || "outline"}>{pay.status}</Badge></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (<Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}><PaymentIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} /><p>No payments</p></Box>)}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </Box>
  );
}
