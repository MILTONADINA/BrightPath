import { useState } from "react";
import CancelIcon from "@mui/icons-material/Cancel";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import DescriptionIcon from "@mui/icons-material/Description";
import WarningIcon from "@mui/icons-material/Warning";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { toast } from "sonner";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { verifyReceipt } from "@/lib/api/financial";
import { useAuth } from "@/contexts/AuthContext";
import { format } from "date-fns";
import { Box } from "@mui/material";
import { formatStoredFeeMoney } from "@/lib/fee-currency";

interface Receipt {
  id: string;
  receipt_number: string;
  receipt_type: string;
  amount: string;
  currency?: string | null;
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

      await verifyReceipt(receipt.id, {
        status,
        notes,
        verifiedBy: profile?.id || undefined,
      });
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["payment-receipts"] });
      await queryClient.invalidateQueries({ queryKey: ["payments"] });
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
      case 'verified': return <CheckCircleIcon sx={{ height: 16, width: 16 }} />;
      case 'rejected': return <CancelIcon sx={{ height: 16, width: 16 }} />;
      case 'flagged': return <WarningIcon sx={{ height: 16, width: 16 }} />;
      default: return <DescriptionIcon sx={{ height: 16, width: 16 }} />;
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent sx={{ maxWidth: '2xl' }}>
        <DialogHeader>
          <DialogTitle>Verify Payment Receipt</DialogTitle>
        </DialogHeader>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div>
              <Box component="h3" sx={{ fontWeight: 600, fontSize: '1.125rem' }}>Receipt #{receipt.receipt_number}</Box>
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', textTransform: 'capitalize' }}>{receipt.receipt_type.replace('_', ' ')}</Box>
            </div>
            <Badge variant={getStatusColor(receipt.verification_status)} sx={{ gap: 0.5 }}>
              {getStatusIcon(receipt.verification_status)}
              {receipt.verification_status}
            </Badge>
          </Box>

          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 2, p: 2, bgcolor: 'grey.100', borderRadius: 2 }}>
            <div>
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Amount</Box>
              <Box component="p" sx={{ fontWeight: 600 }}>{formatStoredFeeMoney(receipt.amount, receipt.currency)}</Box>
            </div>
            <div>
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Transaction Date</Box>
              <Box component="p" sx={{ fontWeight: 600 }}>{format(new Date(receipt.transaction_date), "PPP")}</Box>
            </div>
            <div>
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Payer Name</Box>
              <Box component="p" sx={{ fontWeight: 600 }}>{receipt.payer_name}</Box>
            </div>
            {receipt.bank_name && (
              <div>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Bank</Box>
                <Box component="p" sx={{ fontWeight: 600 }}>{receipt.bank_name}</Box>
              </div>
            )}
            {receipt.payer_phone && (
              <div>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Phone</Box>
                <Box component="p" sx={{ fontWeight: 600 }}>{receipt.payer_phone}</Box>
              </div>
            )}
            {receipt.payer_account && (
              <div>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Account</Box>
                <Box component="p" sx={{ fontWeight: 600 }}>{receipt.payer_account}</Box>
              </div>
            )}
          </Box>

          <Alert>
            <WarningIcon sx={{ height: 16, width: 16 }} />
            <AlertDescription>
              <strong>Verification Required:</strong> Please verify the receipt details against the actual bank statement or transaction confirmation.
            </AlertDescription>
          </Alert>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label>Verification Notes</Label>
            <Textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Add verification notes (required for rejection or flagging)..."
              rows={4}
            />
          </Box>

          <Box sx={{ display: 'flex', gap: 1, justifyContent: 'flex-end' }}>
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => verifyMutation.mutate({ status: 'failed', notes })}
              disabled={verifyMutation.isPending || !notes}
            >
              Reject
            </Button>
            <Button
              variant="outline"
              onClick={() => verifyMutation.mutate({ status: 'pending', notes })}
              disabled={verifyMutation.isPending || !notes}
            >
              Flag for Review
            </Button>
            <Button
              onClick={() => verifyMutation.mutate({ status: 'verified', notes })}
              disabled={verifyMutation.isPending}
            >
              <CheckCircleIcon sx={{ mr: 1, height: 16, width: 16 }} />
              Verify &amp; Approve
            </Button>
          </Box>
        </Box>
      </DialogContent>
    </Dialog>
  );
}
