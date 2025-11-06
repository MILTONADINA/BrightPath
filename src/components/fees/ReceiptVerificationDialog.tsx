import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { toast } from "sonner";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client.ts";
import { useAuth } from "@/contexts/AuthContext";
import { CheckCircle, XCircle, AlertTriangle, FileText } from "lucide-react";
import { format } from "date-fns";

interface Receipt {
  id: string;
  receipt_number: string;
  receipt_type: string;
  amount: number;
  payer_name: string;
  payer_phone?: string;
  payer_account?: string;
  bank_name?: string;
  transaction_date: string;
  verification_status: string;
  verification_notes?: string;
  created_at: string;
  payment_id?: string;
  invoice_id?: string;
}

interface ReceiptVerificationDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  receipt: Receipt | null;
}

export function ReceiptVerificationDialog({
  open,
  onOpenChange,
  receipt,
}: ReceiptVerificationDialogProps) {
  const { profile } = useAuth();
  const queryClient = useQueryClient();
  const [notes, setNotes] = useState(receipt?.verification_notes || "");

  const verifyMutation = useMutation({
    mutationFn: async ({ status, notes }: { status: string; notes: string }) => {
      if (!receipt) return;

      const { error } = await supabase
        .from("payment_receipts")
        .update({
          verification_status: status,
          verification_notes: notes,
          verified_by: profile?.id,
          verified_at: new Date().toISOString(),
        } as Record<string, unknown>)
        .eq("id", receipt.id);

      if (error) throw error;

      // If rejected, update payment status
      if (status === 'rejected' && receipt.payment_id) {
        await supabase
          .from("payments")
          .update({ status: 'failed' } as Record<string, unknown>)
          .eq("id", receipt.payment_id);
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["payment-receipts"] });
      queryClient.invalidateQueries({ queryKey: ["payments"] });
      toast.success("Receipt verification updated");
      onOpenChange(false);
    },
    onError: (error: Error) => {
      toast.error(`Failed to verify receipt: ${error.message}`);
    },
  });

  if (!receipt) return null;

  const getStatusColor = (status: string): "default" | "destructive" | "outline" | "secondary" => {
    switch (status) {
      case 'verified': return 'default';
      case 'rejected': return 'destructive';
      case 'flagged': return 'outline';
      default: return 'secondary';
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'verified': return <CheckCircle className="h-4 w-4" />;
      case 'rejected': return <XCircle className="h-4 w-4" />;
      case 'flagged': return <AlertTriangle className="h-4 w-4" />;
      default: return <FileText className="h-4 w-4" />;
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Verify Payment Receipt</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-semibold text-lg">Receipt #{receipt.receipt_number}</h3>
              <p className="text-sm text-muted-foreground capitalize">{receipt.receipt_type.replace('_', ' ')}</p>
            </div>
            <Badge variant={getStatusColor(receipt.verification_status)} className="gap-1">
              {getStatusIcon(receipt.verification_status)}
              {receipt.verification_status}
            </Badge>
          </div>

          <div className="grid grid-cols-2 gap-4 p-4 bg-muted rounded-lg">
            <div>
              <p className="text-sm text-muted-foreground">Amount</p>
              <p className="font-semibold">KES {receipt.amount.toLocaleString()}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Transaction Date</p>
              <p className="font-semibold">{format(new Date(receipt.transaction_date), "PPP")}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Payer Name</p>
              <p className="font-semibold">{receipt.payer_name}</p>
            </div>
            {receipt.bank_name && (
              <div>
                <p className="text-sm text-muted-foreground">Bank</p>
                <p className="font-semibold">{receipt.bank_name}</p>
              </div>
            )}
            {receipt.payer_phone && (
              <div>
                <p className="text-sm text-muted-foreground">Phone</p>
                <p className="font-semibold">{receipt.payer_phone}</p>
              </div>
            )}
            {receipt.payer_account && (
              <div>
                <p className="text-sm text-muted-foreground">Account</p>
                <p className="font-semibold">{receipt.payer_account}</p>
              </div>
            )}
          </div>

          <Alert>
            <AlertTriangle className="h-4 w-4" />
            <AlertDescription>
              <strong>Verification Required:</strong> Please verify the receipt details against the actual bank statement or transaction confirmation.
            </AlertDescription>
          </Alert>

          <div className="space-y-2">
            <Label>Verification Notes</Label>
            <Textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Add verification notes (required for rejection or flagging)..."
              rows={4}
            />
          </div>

          <div className="flex gap-2 justify-end">
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => verifyMutation.mutate({ status: 'rejected', notes })}
              disabled={verifyMutation.isPending || !notes}
            >
              Reject
            </Button>
            <Button
              variant="outline"
              onClick={() => verifyMutation.mutate({ status: 'flagged', notes })}
              disabled={verifyMutation.isPending}
            >
              Flag for Review
            </Button>
            <Button
              onClick={() => verifyMutation.mutate({ status: 'verified', notes })}
              disabled={verifyMutation.isPending}
            >
              <CheckCircle className="mr-2 h-4 w-4" />
              Verify & Approve
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
