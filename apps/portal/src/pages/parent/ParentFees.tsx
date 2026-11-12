/**
 * Parent Fee Payment Flow
 * Matches specification: Invoice list, Pay Now button, payment method selection (M-Pesa/Airtel/MTN/Stripe),
 * STK Push flow, manual payment with transaction code, success confirmation, receipt download
 */

import { useState, useEffect } from "react";
import CreditCardIcon from "@mui/icons-material/CreditCard";
import DownloadIcon from "@mui/icons-material/Download";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/shared/PageHeader";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { useAuth } from "@/contexts/AuthContext";
import { useChildrenForParent } from "@/hooks/useStudents";
import { studentPortalService } from "@/lib/api/student-portal";
import { PaymentHistoryTimeline } from "@/components/fees/PaymentHistoryTimeline";
import { useGenerateReceiptPDF } from "@/hooks/usePdf";
import { useInvoices } from "@/hooks/useFees";
import { useFeatureConfigurationPrompt } from "@/hooks/useFeatureConfigurationPrompt";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import Box from "@mui/material/Box";
import { FeesSummaryStats } from "./FeesSummaryStats";
import { FeesPaymentDialogs, type InvoiceWithDetails } from "./FeesPaymentDialogs";
import { formatDbDate } from "@/lib/db-calendar-date";
import { formatStoredFeeMoney, resolveFeeAggregateCurrency } from "@/lib/fee-currency";
import { compareExactMoney, subtractExactMoney, sumExactMoney } from '@/lib/exact-money';

export default function ParentFees() {
  const { profile } = useAuth();
  const { data: children, isLoading: childrenLoading } = useChildrenForParent(profile?.id || "");
  const generateReceiptPDF = useGenerateReceiptPDF();
  const { checkAndPrompt, mpesaConfigured } = useFeatureConfigurationPrompt();
  const [selectedChildId, setSelectedChildId] = useState<string | undefined>(undefined);
  const [selectedInvoice, setSelectedInvoice] = useState<InvoiceWithDetails | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<string>("");
  const [mpesaDialogOpen, setMpesaDialogOpen] = useState(false);
  const [airtelDialogOpen, setAirtelDialogOpen] = useState(false);
  const [mtnDialogOpen, setMtnDialogOpen] = useState(false);
  const [manualPaymentDialogOpen, setManualPaymentDialogOpen] = useState(false);
  const [paymentMethodDialogOpen, setPaymentMethodDialogOpen] = useState(false);
  const [stripeDialogOpen, setStripeDialogOpen] = useState(false);
  const [bankTransferDialogOpen, setBankTransferDialogOpen] = useState(false);

  const { data: rawInvoices, isLoading: invoicesLoading } = useInvoices({ student_id: selectedChildId });

  const invoices: InvoiceWithDetails[] = (rawInvoices || []).map((inv) => ({
    ...inv,
    total_amount: inv.total_amount,
    paid_amount: inv.paid_amount,
    balance: subtractExactMoney(inv.total_amount, inv.paid_amount) ?? '0.00',
    currency: inv.currency,
    status: inv.status,
    student_id: inv.student_id,
    students: inv.students ? {
      admission_number: inv.students.admission_number ?? "",
      profiles: { full_name: [inv.students.first_name, inv.students.last_name].filter(Boolean).join(" ") || "Unknown" }
    } : undefined
  }));

  useEffect(() => {
    if (children && children.length > 0 && !selectedChildId) {
      setSelectedChildId(children[0].id);
    }
  }, [children, selectedChildId]);

  const isLoading = childrenLoading || invoicesLoading;
  const totalOutstanding = sumExactMoney(invoices.map((invoice) => invoice.balance), 'outstanding balance');
  const totalPaid = sumExactMoney(invoices.map((invoice) => invoice.paid_amount), 'paid amount');
  // INV-CONTRACT-004 + INV-MONEY-003: /users/me/profile has no currency, and
  // invoice currency is per row; a mixed ledger must never acquire one label.
  const aggregateCurrency = resolveFeeAggregateCurrency(invoices);

  const handlePayNow = (invoice: InvoiceWithDetails) => {
    setSelectedInvoice(invoice);
    setPaymentMethodDialogOpen(true);
  };

  const handlePaymentMethodSelect = async (method: string) => {
    if (!selectedInvoice) return;
    if (method === "mpesa") {
      const isConfigured = await checkAndPrompt("mpesa");
      if (!isConfigured && !mpesaConfigured) return;
    } else if (method === "airtel_money" || method === "airtel") {
      const isConfigured = await checkAndPrompt("airtel");
      if (!isConfigured) return;
    } else if (method === "mtn_momo" || method === "mtn") {
      const isConfigured = await checkAndPrompt("mtn");
      if (!isConfigured) return;
    }
    setPaymentMethod(method);
    setPaymentMethodDialogOpen(false);
    if (method === "mpesa") setMpesaDialogOpen(true);
    else if (method === "airtel_money" || method === "airtel") setAirtelDialogOpen(true);
    else if (method === "mtn_momo" || method === "mtn") setMtnDialogOpen(true);
    else if (method === "stripe") setStripeDialogOpen(true);
    else if (method === "bank_transfer") setBankTransferDialogOpen(true);
    else setManualPaymentDialogOpen(true);
  };

  const handleDownloadReceipt = async (invoiceId: string) => {
    try {
      if (!selectedChildId) throw new Error('Select a child first');
      const payments = await studentPortalService.getPaymentReceipts(selectedChildId, invoiceId);
      if (payments && payments.length > 0) {
        await generateReceiptPDF.mutateAsync({ paymentId: payments[0].id, studentId: selectedChildId });
      } else {
        toast.error("No receipt available for this invoice");
      }
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      toast.error(`Failed to download receipt: ${errorMessage}`);
    }
  };

  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh' }}>
        <LoadingSpinner />
      </Box>
    );
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Fee Payments" description="View and pay fees for your children" />

      {/* Child Selector */}
      {children && children.length > 1 && (
        <Card>
          <CardHeader>
            <CardTitle>Select Child</CardTitle>
            <CardDescription>View fees for a specific child</CardDescription>
          </CardHeader>
          <CardContent>
            <Select value={selectedChildId || ""} onValueChange={setSelectedChildId}>
              <SelectTrigger sx={{ minHeight: '44px' }}>
                <SelectValue placeholder="Select a child" />
              </SelectTrigger>
              <SelectContent>
                {children.map((child) => (
                  <SelectItem key={child.id} value={child.id}>
                    {child.profiles?.full_name} ({child.admission_number})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </CardContent>
        </Card>
      )}

      <FeesSummaryStats
        totalOutstanding={totalOutstanding}
        totalPaid={totalPaid}
        invoiceCount={invoices?.length || 0}
        currencyResolution={aggregateCurrency}
      />

      {/* Invoices List */}
      <Card>
        <CardHeader>
          <CardTitle>Invoices</CardTitle>
          <CardDescription>
            {selectedChildId && children?.find(c => c.id === selectedChildId)?.profiles?.full_name
              ? `Invoices for ${children.find(c => c.id === selectedChildId)?.profiles?.full_name}`
              : "Select a child to view invoices"}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {!selectedChildId ? (
            <Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}>Please select a child to view invoices</Box>
          ) : !invoices || invoices.length === 0 ? (
            <Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}>No invoices found for this child</Box>
          ) : (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              {invoices.map((invoice) => (
                <Card key={invoice.id} className="border-l-4 border-l-primary">
                  <CardContent sx={{ p: 2 }}>
                    <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 2 }}>
                      <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 1 }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                          <Box component="h3" sx={{ fontWeight: 600, fontSize: '1.125rem' }}>{invoice.invoice_number}</Box>
                          <Badge variant={invoice.status === "paid" ? "default" : invoice.status === "partial" ? "secondary" : invoice.status === "overdue" ? "destructive" : "outline"}>
                            {invoice.status}
                          </Badge>
                        </Box>
                        <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Due: {formatDbDate(invoice.due_date, "MMM d, yyyy")}</Box>
                        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 2, fontSize: '0.875rem' }}>
                          <div>
                            <Box component="p" sx={{ color: 'text.secondary' }}>Total</Box>
                            <Box component="p" sx={{ fontWeight: 600 }}>{formatStoredFeeMoney(invoice.total_amount, invoice.currency)}</Box>
                          </div>
                          <div>
                            <Box component="p" sx={{ color: 'text.secondary' }}>Paid</Box>
                            <Box component="p" sx={{ fontWeight: 600, color: 'success.main' }}>{formatStoredFeeMoney(invoice.paid_amount || 0, invoice.currency)}</Box>
                          </div>
                          <div>
                            <Box component="p" sx={{ color: 'text.secondary' }}>Balance</Box>
                            <Box component="p" sx={{ fontWeight: 600, color: 'warning.main' }}>{formatStoredFeeMoney(invoice.balance, invoice.currency)}</Box>
                          </div>
                        </Box>
                      </Box>
                      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                        {compareExactMoney(invoice.balance, '0.00') === 1 && (
                          <Button onClick={() => handlePayNow(invoice)} sx={{ minHeight: '44px' }} size="lg">
                            <CreditCardIcon sx={{ mr: 1, height: 16, width: 16 }} />Pay Now
                          </Button>
                        )}
                        <Button variant="outline" onClick={() => { void handleDownloadReceipt(invoice.id); }} sx={{ minHeight: '44px' }}>
                          <DownloadIcon sx={{ mr: 1, height: 16, width: 16 }} />Receipt
                        </Button>
                      </Box>
                    </Box>
                  </CardContent>
                </Card>
              ))}
            </Box>
          )}
        </CardContent>
      </Card>

      {/* Payment History */}
      {selectedChildId && (
        <Card>
          <CardHeader>
            <CardTitle>Payment History</CardTitle>
            <CardDescription>
              View all payment transactions for {children?.find(c => c.id === selectedChildId)?.profiles?.full_name}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <PaymentHistoryTimeline studentId={selectedChildId} />
          </CardContent>
        </Card>
      )}

      <FeesPaymentDialogs
        selectedInvoice={selectedInvoice}
        paymentMethod={paymentMethod}
        paymentMethodDialogOpen={paymentMethodDialogOpen}
        setPaymentMethodDialogOpen={setPaymentMethodDialogOpen}
        handlePaymentMethodSelect={(method) => { void handlePaymentMethodSelect(method); }}
        mpesaDialogOpen={mpesaDialogOpen}
        setMpesaDialogOpen={setMpesaDialogOpen}
        airtelDialogOpen={airtelDialogOpen}
        setAirtelDialogOpen={setAirtelDialogOpen}
        mtnDialogOpen={mtnDialogOpen}
        setMtnDialogOpen={setMtnDialogOpen}
        manualPaymentDialogOpen={manualPaymentDialogOpen}
        setManualPaymentDialogOpen={setManualPaymentDialogOpen}
        bankTransferDialogOpen={bankTransferDialogOpen}
        setBankTransferDialogOpen={setBankTransferDialogOpen}
        stripeDialogOpen={stripeDialogOpen}
        setStripeDialogOpen={setStripeDialogOpen}
      />
    </Box>
  );
}
