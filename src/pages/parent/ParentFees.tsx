/**
 * Parent Fee Payment Flow
 * Matches specification: Invoice list, Pay Now button, payment method selection (M-Pesa/Airtel/MTN/Stripe),
 * STK Push flow, manual payment with transaction code, success confirmation, receipt download
 */

import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/shared/PageHeader";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { useAuth } from "@/contexts/AuthContext";
import { useChildrenForParent } from "@/hooks/useStudents";
import { supabase } from "@/integrations/supabase/client";
import { formatCurrency } from "@/lib/utils";
import {
  DollarSign,
  CreditCard,
  Download,
  Smartphone,
  Receipt,
  CheckCircle,
  AlertCircle,
  FileText,
} from "lucide-react";
import { MpesaPaymentDialog } from "@/components/fees/MpesaPaymentDialog";
import { AirtelMoneyPaymentDialog } from "@/components/fees/AirtelMoneyPaymentDialog";
import { MTNMobileMoneyPaymentDialog } from "@/components/fees/MTNMobileMoneyPaymentDialog";
import { ManualPaymentDialog } from "@/components/fees/ManualPaymentDialog";
import { BankTransferDialog } from "@/components/fees/BankTransferDialog";
import { PaymentHistoryTimeline } from "@/components/fees/PaymentHistoryTimeline";
import { useGenerateReceiptPDF } from "@/hooks/useFees";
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

  // Get invoices for selected child
  const { data: invoices, isLoading: invoicesLoading } = useQuery({
    queryKey: ["parent-invoices", selectedChildId],
    queryFn: async () => {
      if (!selectedChildId) return [];

      const { data, error } = await supabase
        .from("invoices")
        .select(`
          id,
          invoice_number,
          total_amount,
          paid_amount,
          status,
          due_date,
          student_id,
          students!inner(
            profiles:profile_id(
              full_name
            ),
            admission_number
          )
        `)
        .eq("student_id", selectedChildId)
        .order("created_at", { ascending: false });

      if (error) throw error;

      type InvoiceRow = {
        total_amount: number | string;
        paid_amount?: number | string | null;
        [key: string]: unknown;
      };
      return (data || []).map((inv: InvoiceRow) => ({
        ...inv,
        balance: Number(inv.total_amount) - Number(inv.paid_amount || 0),
      })) as InvoiceWithDetails[];
    },
    enabled: !!selectedChildId,
  });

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
      const { data: payments } = await supabase
        .from("payments")
        .select(`
          id,
          receipts(
            receipt_number,
            issued_at
          )
        `)
        .eq("invoice_id", invoiceId)
        .eq("status", "completed");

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
      <div className="flex items-center justify-center min-h-screen">
        <LoadingSpinner />
      </div>
    );
  }

  return (
    <div className="space-y-6">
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
              <SelectTrigger className="min-h-[44px]">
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
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Total Outstanding
            </CardTitle>
            <AlertCircle className="h-5 w-5 text-warning" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatCurrency(totalOutstanding, profile?.currency || "KES")}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Total Paid
            </CardTitle>
            <CheckCircle className="h-5 w-5 text-success" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-success">{formatCurrency(totalPaid, profile?.currency || "KES")}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Total Invoices
            </CardTitle>
            <Receipt className="h-5 w-5 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{invoices?.length || 0}</div>
          </CardContent>
        </Card>
      </div>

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
            <div className="text-center py-12 text-muted-foreground">
              Please select a child to view invoices
            </div>
          ) : !invoices || invoices.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              No invoices found for this child
            </div>
          ) : (
            <div className="space-y-4">
              {invoices.map((invoice) => (
                <Card key={invoice.id} className="border-l-4 border-l-primary">
                  <CardContent className="p-4">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1 space-y-2">
                        <div className="flex items-center gap-2">
                          <h3 className="font-semibold text-lg">{invoice.invoice_number}</h3>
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
                        </div>
                        <p className="text-sm text-muted-foreground">
                          Due: {format(new Date(invoice.due_date), "MMM d, yyyy")}
                        </p>
                        <div className="grid grid-cols-3 gap-4 text-sm">
                          <div>
                            <p className="text-muted-foreground">Total</p>
                            <p className="font-semibold">{formatCurrency(invoice.total_amount, profile?.currency || "KES")}</p>
                          </div>
                          <div>
                            <p className="text-muted-foreground">Paid</p>
                            <p className="font-semibold text-success">
                              {formatCurrency(invoice.paid_amount || 0, profile?.currency || "KES")}
                            </p>
                          </div>
                          <div>
                            <p className="text-muted-foreground">Balance</p>
                            <p className="font-semibold text-warning">
                              {formatCurrency(invoice.balance, profile?.currency || "KES")}
                            </p>
                          </div>
                        </div>
                      </div>
                      <div className="flex flex-col gap-2">
                        {invoice.balance > 0 && (
                          <Button
                            onClick={() => handlePayNow(invoice)}
                            className="min-h-[44px]"
                            size="lg"
                          >
                            <CreditCard className="mr-2 h-4 w-4" />
                            Pay Now
                          </Button>
                        )}
                        <Button
                          variant="outline"
                          onClick={() => handleDownloadReceipt(invoice.id)}
                          className="min-h-[44px]"
                        >
                          <Download className="mr-2 h-4 w-4" />
                          Receipt
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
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
          <div className="space-y-4 py-4">
            <PaymentMethodSelector
              value={paymentMethod}
              onValueChange={handlePaymentMethodSelect}
              includeManualMethods={true}
            />
            {selectedInvoice && (
              <div className="p-4 bg-muted rounded-lg">
                <p className="text-sm text-muted-foreground">Amount to pay:</p>
                <p className="text-2xl font-bold">{formatCurrency(selectedInvoice.balance, profile?.currency || "KES")}</p>
              </div>
            )}
          </div>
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
        <Dialog open={stripeDialogOpen} onOpenChange={setStripeDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Stripe Payment</DialogTitle>
              <DialogDescription>
                Pay invoice {selectedInvoice.invoice_number} using a credit or debit card
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <p className="text-sm text-muted-foreground">
                  Amount: <span className="font-semibold">{formatCurrency(selectedInvoice.balance, profile?.currency || "KES")}</span>
                </p>
                <p className="text-sm text-muted-foreground">
                  Stripe payment integration is being configured. Please use M-Pesa or manual payment for now.
                </p>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setStripeDialogOpen(false)}>
                Cancel
              </Button>
              <Button
                onClick={async () => {
                  try {
                    // Create Stripe Checkout Session
                    const { data, error } = await supabase.functions.invoke("create-stripe-checkout-session", {
                      body: {
                        invoiceId: selectedInvoice.id,
                        invoiceNumber: selectedInvoice.invoice_number,
                        amount: selectedInvoice.balance,
                        currency: (profile?.currency || "KES").toLowerCase(),
                        email: profile?.email,
                        studentName: selectedInvoice.students?.profiles?.full_name || "Student",
                      },
                    });

                    if (error) {
                      toast.error(`Failed to initiate payment: ${error.message || "Stripe is not configured"}`);
                      return;
                    }

                    if (!data?.checkoutUrl) {
                      toast.error("Stripe payment is not configured. Please use another payment method.");
                      return;
                    }

                    // Redirect to Stripe Checkout
                    window.location.href = data.checkoutUrl;
                  } catch (err: unknown) {
                    const errorMessage = err instanceof Error ? err.message : String(err);
                    toast.error(`Failed to initiate payment: ${errorMessage}`);
                  }
                }}
              >
                Continue to Payment
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}

