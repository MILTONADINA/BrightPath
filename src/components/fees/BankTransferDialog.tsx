import { useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { AlertCircle, Copy, CheckCircle, Building2 } from "lucide-react";
import { formatCurrency } from "@/lib/utils";

interface BankTransferDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  invoiceId: string;
  invoiceNumber: string;
  amount: number;
}

export function BankTransferDialog({
  open,
  onOpenChange,
  invoiceId,
  invoiceNumber,
  amount,
}: BankTransferDialogProps) {
  const { profile } = useAuth();
  const queryClient = useQueryClient();
  const [transactionReference, setTransactionReference] = useState("");
  const [notes, setNotes] = useState("");
  const [copied, setCopied] = useState(false);

  // Fetch school bank account details
  const { data: bankAccounts, isLoading: isLoadingAccounts } = useQuery({
    queryKey: ["bank-accounts", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];
      const { data, error } = await supabase
        .from("bank_accounts")
        .select("id, name, bank_name, account_name, account_number, currency, is_active")
        .eq("tenant_id", profile.tenant_id)
        .eq("is_active", true)
        .order("created_at", { ascending: false })
        .limit(1);

      if (error) throw error;
      return data || [];
    },
    enabled: open && !!profile?.tenant_id,
  });

  const primaryAccount = bankAccounts?.[0];

  // Create pending payment record
  const createPaymentMutation = useMutation({
    mutationFn: async () => {
      if (!transactionReference.trim()) {
        throw new Error("Transaction reference is required");
      }

      // Create pending payment record
      const { data: payment, error: paymentError } = await supabase
        .from("payments")
        .insert({
          invoice_id: invoiceId,
          amount: amount,
          method: "bank_transfer",
          provider: primaryAccount?.bank_name || "bank",
          status: "pending",
          payment_reference: transactionReference.trim(),
          metadata: {
            notes: notes.trim() || null,
            bank_account_id: primaryAccount?.id || null,
            bank_name: primaryAccount?.bank_name || null,
            account_number: primaryAccount?.account_number || null,
          },
        })
        .select()
        .single();

      if (paymentError) throw paymentError;

      // Create notification for current user (finance team can see it in notifications)
      if (profile?.tenant_id && profile.id) {
        await supabase.from("notifications").insert({
          tenant_id: profile.tenant_id,
          recipient_id: profile.id,
          channel: "in_app",
          body: `Invoice ${invoiceNumber}: Bank transfer payment of ${formatCurrency(amount)} pending verification. Reference: ${transactionReference}`,
          notification_type: "payment_pending",
          subject: "Bank Transfer Payment Pending",
          status: "pending",
          metadata: {
            invoice_id: invoiceId,
            payment_id: payment.id,
            invoice_number: invoiceNumber,
          },
        });
      }

      return payment;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["invoices"] });
      queryClient.invalidateQueries({ queryKey: ["payments"] });
      toast.success("Payment submitted for verification. You'll be notified once it's confirmed.");
      onOpenChange(false);
      setTransactionReference("");
      setNotes("");
    },
    onError: (error: Error) => {
      toast.error(`Failed to submit payment: ${error.message}`);
    },
  });

  const handleCopyAccountDetails = () => {
    if (!primaryAccount) return;

    const accountDetails = `Bank: ${primaryAccount.bank_name}\nAccount Name: ${primaryAccount.account_name}\nAccount Number: ${primaryAccount.account_number}\nAmount: ${formatCurrency(amount, primaryAccount.currency || "KES")}\nReference: ${invoiceNumber}`;

    navigator.clipboard.writeText(accountDetails).then(() => {
      setCopied(true);
      toast.success("Bank account details copied to clipboard");
      setTimeout(() => setCopied(false), 2000);
    });
  };

  if (isLoadingAccounts) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Bank Transfer Payment</DialogTitle>
            <DialogDescription>Loading bank account details...</DialogDescription>
          </DialogHeader>
        </DialogContent>
      </Dialog>
    );
  }

  if (!primaryAccount) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Bank Transfer Payment</DialogTitle>
            <DialogDescription>Bank account not configured</DialogDescription>
          </DialogHeader>
          <Alert>
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>
              Bank account details are not configured. Please contact the school administration for payment instructions.
            </AlertDescription>
          </Alert>
          <DialogFooter>
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Bank Transfer Payment</DialogTitle>
          <DialogDescription>
            Transfer the payment amount to the school's bank account below
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <Alert>
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>
              Invoice <strong>{invoiceNumber}</strong> - Amount: <strong>{formatCurrency(amount, primaryAccount.currency || "KES")}</strong>
            </AlertDescription>
          </Alert>

          <div className="border rounded-lg p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold flex items-center gap-2">
                <Building2 className="h-5 w-5" />
                School Bank Account Details
              </h3>
              <Button variant="outline" size="sm" onClick={handleCopyAccountDetails}>
                {copied ? (
                  <>
                    <CheckCircle className="mr-2 h-4 w-4" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="mr-2 h-4 w-4" />
                    Copy Details
                  </>
                )}
              </Button>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label className="text-xs text-muted-foreground">Bank Name</Label>
                <p className="font-medium">{primaryAccount.bank_name}</p>
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Account Name</Label>
                <p className="font-medium">{primaryAccount.account_name}</p>
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Account Number</Label>
                <p className="font-medium font-mono">{primaryAccount.account_number}</p>
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Amount</Label>
                <p className="font-medium">{formatCurrency(amount, primaryAccount.currency || "KES")}</p>
              </div>
            </div>

            <div className="pt-2 border-t">
              <Label className="text-xs text-muted-foreground">Payment Reference</Label>
              <p className="font-medium font-mono text-sm">{invoiceNumber}</p>
              <p className="text-xs text-muted-foreground mt-1">
                Use this invoice number as the payment reference when making the transfer
              </p>
            </div>
          </div>

          <Alert>
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>
              After completing the bank transfer, enter the transaction reference number below to submit your payment for verification.
            </AlertDescription>
          </Alert>

          <div className="space-y-2">
            <Label htmlFor="transaction-reference">Transaction Reference Number *</Label>
            <Input
              id="transaction-reference"
              value={transactionReference}
              onChange={(e) => setTransactionReference(e.target.value)}
              placeholder="Enter the transaction reference from your bank"
              required
            />
            <p className="text-xs text-muted-foreground">
              This is the reference number provided by your bank after completing the transfer
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="notes">Additional Notes (Optional)</Label>
            <Textarea
              id="notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Any additional information about this payment..."
              rows={3}
            />
          </div>

          <div className="flex items-center gap-2 p-3 bg-muted rounded-lg">
            <Badge variant="outline">Pending Verification</Badge>
            <p className="text-sm text-muted-foreground">
              Your payment will be verified by the finance team within 1-2 business days
            </p>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            onClick={() => createPaymentMutation.mutate()}
            disabled={createPaymentMutation.isPending || !transactionReference.trim()}
          >
            {createPaymentMutation.isPending ? "Submitting..." : "Submit Payment"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

