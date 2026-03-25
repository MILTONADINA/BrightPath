/**
 * Parent Fee Payment Flow
 * Matches specification: Invoice list, Pay Now button, payment method selection (M-Pesa/Airtel/MTN/Stripe),
 * STK Push flow, manual payment with transaction code, success confirmation, receipt download
 */

import { useState, useEffect } from "react";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CreditCardIcon from "@mui/icons-material/CreditCard";
import DescriptionIcon from "@mui/icons-material/Description";
import DownloadIcon from "@mui/icons-material/Download";
import ErrorIcon from "@mui/icons-material/Error";
import ReceiptIcon from "@mui/icons-material/Receipt";
import SmartphoneIcon from "@mui/icons-material/Smartphone";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/shared/PageHeader";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { useAuth } from "@/contexts/AuthContext";
import { useChildrenForParent } from "@/hooks/useStudents";
import { studentPortalService } from "@/lib/api/student-portal";
import { formatCurrency } from "@/lib/utils";
import { MpesaPaymentDialog } from "@/components/fees/MpesaPaymentDialog";
import { AirtelMoneyPaymentDialog } from "@/components/fees/AirtelMoneyPaymentDialog";
import { MTNMobileMoneyPaymentDialog } from "@/components/fees/MTNMobileMoneyPaymentDialog";
import { StripePaymentDialog } from "@/components/fees/StripePaymentDialog";
import { ManualPaymentDialog } from "@/components/fees/ManualPaymentDialog";
import { BankTransferDialog } from "@/components/fees/BankTransferDialog";
import { PaymentHistoryTimeline } from "@/components/fees/PaymentHistoryTimeline";
import { useGenerateReceiptPDF } from "@/hooks/usePdf";
import { useInvoices } from "@/hooks/useFinance";
import { useFeatureConfigurationPrompt } from "@/hooks/useFeatureConfigurationPrompt";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { PaymentMethodSelector } from "@/components/fees/PaymentMethodSelector";
import { toast } from "sonner";
import { format } from "date-fns";
import Box from "@mui/material/Box";

interface InvoiceWithDetails {
  id: string;
  invoice_number: string;
  total_amount: number;
  paid_amount: number;
  balance: number;
  status: string;
  due_date: string;
  student_id: string;
  students?: {
    profiles?: {
      full_name: string;
    };
    admission_number: string;
  };
}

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

  // Get invoices for selected child using Backend API
  const { invoices: rawInvoices, isLoading: invoicesLoading } = useInvoices({
    student_id: selectedChildId
  });

  // Transform invoices to include balance
  const invoices: InvoiceWithDetails[] = (rawInvoices || []).map((inv) => ({
    ...inv,
    // Ensure we map backend fields to expected UI fields
    total_amount: inv.total_amount,
    paid_amount: inv.paid_amount,
    balance: Number(inv.total_amount) - Number(inv.paid_amount || 0),
    // Map status if needed (backend likely matches)
    status: inv.status,
    student_id: inv.student_id,
    // Optional: map student details if available, or fallback
    students: inv.students ? {
      admission_number: inv.students.admission_number,
      profiles: {
        full_name: inv.students.profiles?.full_name || "Unknown"
      }
    } : undefined
  }));

  // Auto-select first child
  useEffect(() => {
    if (children && children.length > 0 && !selectedChildId) {
      setSelectedChildId(children[0].id);
    }
  }, [children, selectedChildId]);

  const isLoading = childrenLoading || invoicesLoading;

  const totalOutstanding = invoices?.reduce((sum, inv) => sum + inv.balance, 0) || 0;
  const totalPaid = invoices?.reduce((sum, inv) => sum + Number(inv.paid_amount || 0), 0) || 0;

  const handlePayNow = (invoice: InvoiceWithDetails) => {
    setSelectedInvoice(invoice);
    setPaymentMethodDialogOpen(true);
  };

  const handlePaymentMethodSelect = async (method: string) => {
    if (!selectedInvoice) return;

    // Check configuration for payment methods that require setup
    if (method === "mpesa") {
      const isConfigured = await checkAndPrompt("mpesa");
      if (!isConfigured && !mpesaConfigured) {
        return; // User was prompted to set up, don't proceed
      }
    } else if (method === "airtel_money" || method === "airtel") {
      const isConfigured = await checkAndPrompt("airtel");
      if (!isConfigured) {
        return; // User was prompted to set up, don't proceed
      }
    } else if (method === "mtn_momo" || method === "mtn") {
      const isConfigured = await checkAndPrompt("mtn");
      if (!isConfigured) {
        return; // User was prompted to set up, don't proceed
      }
    }

    setPaymentMethod(method);
    setPaymentMethodDialogOpen(false);

    if (method === "mpesa") {
      setMpesaDialogOpen(true);
    } else if (method === "airtel_money" || method === "airtel") {
      setAirtelDialogOpen(true);
    } else if (method === "mtn_momo" || method === "mtn") {
      setMtnDialogOpen(true);
    } else if (method === "stripe") {
      setStripeDialogOpen(true);
    } else if (method === "bank_transfer") {
      setBankTransferDialogOpen(true);
    } else {
      // Manual payment (cash, cheque)
      setManualPaymentDialogOpen(true);
    }
  };

  const handleDownloadReceipt = async (invoiceId: string) => {
    try {
      // Get payment receipts for this invoice
      const payments = await studentPortalService.getPaymentReceipts(invoiceId);

      if (payments && payments.length > 0) {
        // Generate and download PDF receipt for the first completed payment
        const paymentId = payments[0].id;
        await generateReceiptPDF.mutateAsync({ paymentId });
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
      <PageHeader
        title="Fee Payments"
        description="View and pay fees for your children"
      />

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

      {/* Summary Stats */}
      <Box sx={{ gridTemplateColumns: { md: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>
              Total Outstanding
            </CardTitle>
            <ErrorIcon sx={{ height: 20, width: 20, color: 'warning.main' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{formatCurrency(totalOutstanding, profile?.currency || "KES")}</Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>
              Total Paid
            </CardTitle>
            <CheckCircleIcon sx={{ height: 20, width: 20, color: 'success.main' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'success.main' }}>{formatCurrency(totalPaid, profile?.currency || "KES")}</Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>
              Total Invoices
            </CardTitle>
            <ReceiptIcon sx={{ height: 20, width: 20, color: 'text.secondary' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{invoices?.length || 0}</Box>
          </CardContent>
        </Card>
      </Box>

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
            <Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}>
              Please select a child to view invoices
            </Box>
          ) : !invoices || invoices.length === 0 ? (
            <Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}>
              No invoices found for this child
            </Box>
          ) : (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              {invoices.map((invoice) => (
                <Card key={invoice.id} className="border-l-4 border-l-primary">
                  <CardContent sx={{ p: 2 }}>
                    <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 2 }}>
                      <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 1 }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                          <Box component="h3" sx={{ fontWeight: 600, fontSize: '1.125rem' }}>{invoice.invoice_number}</Box>
                          <Badge
                            variant={
                              invoice.status === "paid"
                                ? "default"
                                : invoice.status === "partial"
                                  ? "secondary"
                                  : invoice.status === "overdue"
                                    ? "destructive"
                                    : "outline"
                            }
                          >
                            {invoice.status}
                          </Badge>
                        </Box>
                        <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                          Due: {format(new Date(invoice.due_date), "MMM d, yyyy")}
                        </Box>
                        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 2, fontSize: '0.875rem' }}>
                          <div>
                            <Box component="p" sx={{ color: 'text.secondary' }}>Total</Box>
                            <Box component="p" sx={{ fontWeight: 600 }}>{formatCurrency(invoice.total_amount, profile?.currency || "KES")}</Box>
                          </div>
                          <div>
                            <Box component="p" sx={{ color: 'text.secondary' }}>Paid</Box>
                            <Box component="p" sx={{ fontWeight: 600, color: 'success.main' }}>
                              {formatCurrency(invoice.paid_amount || 0, profile?.currency || "KES")}
                            </Box>
                          </div>
                          <div>
                            <Box component="p" sx={{ color: 'text.secondary' }}>Balance</Box>
                            <Box component="p" sx={{ fontWeight: 600, color: 'warning.main' }}>
                              {formatCurrency(invoice.balance, profile?.currency || "KES")}
                            </Box>
                          </div>
                        </Box>
                      </Box>
                      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                        {invoice.balance > 0 && (
                          <Button
                            onClick={() => handlePayNow(invoice)}
                            sx={{ minHeight: '44px' }}
                            size="lg"
                          >
                            <CreditCardIcon sx={{ mr: 1, height: 16, width: 16 }} />
                            Pay Now
                          </Button>
                        )}
                        <Button
                          variant="outline"
                          onClick={() => handleDownloadReceipt(invoice.id)}
                          sx={{ minHeight: '44px' }}
                        >
                          <DownloadIcon sx={{ mr: 1, height: 16, width: 16 }} />
                          Receipt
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

      {/* Payment Method Selection Dialog */}
      <Dialog open={paymentMethodDialogOpen} onOpenChange={setPaymentMethodDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Select Payment Method</DialogTitle>
            <DialogDescription>
              Choose how you want to pay invoice {selectedInvoice?.invoice_number}
            </DialogDescription>
          </DialogHeader>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, py: 2 }}>
            <PaymentMethodSelector
              value={paymentMethod}
              onValueChange={handlePaymentMethodSelect}
              includeManualMethods={true}
            />
            {selectedInvoice && (
              <Box sx={{ p: 2, bgcolor: 'action.hover', borderRadius: '8px' }}>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Amount to pay:</Box>
                <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{formatCurrency(selectedInvoice.balance, profile?.currency || "KES")}</Box>
              </Box>
            )}
          </Box>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPaymentMethodDialogOpen(false)}>
              Cancel
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* M-Pesa Payment Dialog */}
      {selectedInvoice && (
        <MpesaPaymentDialog
          open={mpesaDialogOpen}
          onOpenChange={setMpesaDialogOpen}
          invoice={selectedInvoice}
          balance={selectedInvoice.balance}
        />
      )}

      {/* Airtel Money Payment Dialog */}
      {selectedInvoice && (
        <AirtelMoneyPaymentDialog
          open={airtelDialogOpen}
          onOpenChange={setAirtelDialogOpen}
          invoice={selectedInvoice}
          balance={selectedInvoice.balance}
        />
      )}

      {/* MTN Mobile Money Payment Dialog */}
      {selectedInvoice && (
        <MTNMobileMoneyPaymentDialog
          open={mtnDialogOpen}
          onOpenChange={setMtnDialogOpen}
          invoice={selectedInvoice}
          balance={selectedInvoice.balance}
        />
      )}

      {/* Manual Payment Dialog */}
      {selectedInvoice && (
        <ManualPaymentDialog
          open={manualPaymentDialogOpen}
          onOpenChange={setManualPaymentDialogOpen}
          invoiceId={selectedInvoice.id}
          invoiceNumber={selectedInvoice.invoice_number}
          outstandingAmount={selectedInvoice.balance}
        />
      )}

      {/* Bank Transfer Dialog */}
      {selectedInvoice && (
        <BankTransferDialog
          open={bankTransferDialogOpen}
          onOpenChange={setBankTransferDialogOpen}
          invoiceId={selectedInvoice.id}
          invoiceNumber={selectedInvoice.invoice_number}
          amount={selectedInvoice.balance}
        />
      )}

      {/* Stripe Payment Dialog */}
      {selectedInvoice && (
        <StripePaymentDialog
          open={stripeDialogOpen}
          onOpenChange={setStripeDialogOpen}
          invoice={selectedInvoice}
          balance={selectedInvoice.balance}
        />
      )}
    </Box>
  );
}

