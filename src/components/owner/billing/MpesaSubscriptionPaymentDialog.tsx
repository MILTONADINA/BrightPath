import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Loader2, Smartphone } from "lucide-react";

type Invoice = any;

export function MpesaSubscriptionPaymentDialog({
  invoice,
  open,
  onOpenChange,
}: {
  invoice: Invoice;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const queryClient = useQueryClient();
  const [phoneNumber, setPhoneNumber] = useState("");
  const [amount, setAmount] = useState(invoice.total_amount - (invoice.paid_amount || 0));

  const initiateMpesa = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.functions.invoke("initiate-mpesa-payment", {
        body: {
          phoneNumber,
          amount,
          invoiceId: invoice.id,
          accountReference: invoice.invoice_number,
          transactionDesc: `Subscription payment for ${invoice.invoice_number}`,
        },
      });

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      toast.success("M-Pesa payment initiated. Check your phone for the prompt.");
      queryClient.invalidateQueries({ queryKey: ["subscription-invoices"] });
      onOpenChange(false);
    },
    onError: (error: Error) => {
      toast.error(`Failed to initiate M-Pesa payment: ${error.message}`);
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    // Validate phone number format
    const phoneRegex = /^254[17]\d{8}$/;
    if (!phoneRegex.test(phoneNumber)) {
      toast.error("Please enter a valid phone number (254XXXXXXXXX)");
      return;
    }

    initiateMpesa.mutate();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Smartphone className="h-5 w-5" />
            Pay with M-Pesa - {invoice.invoice_number}
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <Label>Phone Number</Label>
            <Input
              type="tel"
              value={phoneNumber}
              onChange={(e) => setPhoneNumber(e.target.value)}
              placeholder="254712345678"
              required
            />
            <p className="text-xs text-muted-foreground mt-1">
              Enter M-Pesa registered number (254XXXXXXXXX)
            </p>
          </div>

          <div>
            <Label>Amount (KES)</Label>
            <Input
              type="number"
              value={amount}
              onChange={(e) => setAmount(Number(e.target.value))}
              max={invoice.total_amount - (invoice.paid_amount || 0)}
              min={1}
              required
            />
            <div className="text-sm text-muted-foreground mt-1">
              Balance: KES {(invoice.total_amount - (invoice.paid_amount || 0)).toLocaleString()}
            </div>
          </div>

          <div className="bg-muted p-3 rounded-md text-sm">
            <p className="font-medium mb-1">Payment Process:</p>
            <ol className="list-decimal list-inside space-y-1 text-muted-foreground">
              <li>Enter your M-Pesa phone number</li>
              <li>Click "Initiate Payment"</li>
              <li>Check your phone for M-Pesa prompt</li>
              <li>Enter your M-Pesa PIN to complete</li>
            </ol>
          </div>

          <div className="flex gap-2">
            <Button type="submit" disabled={initiateMpesa.isPending}>
              {initiateMpesa.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {initiateMpesa.isPending ? "Initiating..." : "Initiate Payment"}
            </Button>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
