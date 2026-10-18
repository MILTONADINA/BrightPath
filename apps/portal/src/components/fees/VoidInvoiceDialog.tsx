import { useState } from "react";
import WarningIcon from "@mui/icons-material/Warning";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useToast } from "@/hooks/useToast";
import { backendApi } from "@/lib/backend-api";
import { useQueryClient } from "@tanstack/react-query";
import { Box } from "@mui/material";

interface VoidInvoiceDialogProps {
  open: boolean;
  onClose: () => void;
  invoiceId: string;
  invoiceNumber: string;
}

export function VoidInvoiceDialog({
  open,
  onClose,
  invoiceId,
  invoiceNumber,
}: VoidInvoiceDialogProps) {
  const [reason, setReason] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const handleVoid = async () => {
    if (!reason.trim()) {
      toast({
        title: "Reason required",
        description: "Please provide a reason for voiding this invoice.",
        variant: "destructive",
      });
      return;
    }

    setIsSubmitting(true);
    try {
      // Void endpoint hard-codes status:'cancelled' server-side (the verb's only
      // valid outcome) and folds the reason into notes — we send metadata only.
      await backendApi.put(`/finance/invoices/${invoiceId}/void`, {
        metadata: {
          voided_reason: reason,
          voided_at: new Date().toISOString(),
        },
      });

      // Log audit event via API. tenant_id/user_id are derived server-side from
      // the JWT, so we send only the whitelisted DTO fields. A failure here must
      // never mask the already-successful void, so it is isolated in its own
      // try/catch.
      try {
        await backendApi.post('/audit-logs', {
          action: "void_invoice",
          entity_type: "invoice",
          entity_id: invoiceId,
          metadata: {
            invoice_number: invoiceNumber,
            reason,
          },
        });
      } catch (auditError: unknown) {
        const { prodConsole } = await import("@/lib/production-logger");
        prodConsole.error("Failed to record void-invoice audit log:", auditError);
      }

      await queryClient.invalidateQueries({ queryKey: ["invoices"] });
      await queryClient.invalidateQueries({ queryKey: ["invoice", invoiceId] });

      toast({
        title: "Invoice voided",
        description: "The invoice has been voided and will no longer appear in active invoices.",
      });

      onClose();
      setReason("");
    } catch (error: unknown) {
      const { prodConsole } = await import("@/lib/production-logger");
      prodConsole.error("Failed to void invoice:", error);
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to void invoice",
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Void Invoice</DialogTitle>
          <DialogDescription>
            Voiding invoice {invoiceNumber}. This action cannot be undone.
          </DialogDescription>
        </DialogHeader>

        <Alert variant="destructive">
          <WarningIcon sx={{ height: 16, width: 16 }} />
          <AlertDescription>
            Voiding an invoice will cancel it and remove it from active invoices. Any payments
            associated with this invoice will remain in the system but will be marked as orphaned.
          </AlertDescription>
        </Alert>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, py: 2 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="reason">
              Reason for Voiding <Box component="span" sx={{ color: 'error.main' }}>*</Box>
            </Label>
            <Textarea
              id="reason"
              placeholder="e.g., Duplicate invoice, incorrect amount, student withdrawn..."
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              rows={4}
              required
            />
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
              This reason will be recorded in the audit log.
            </Box>
          </Box>
        </Box>

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button
            onClick={() => { void handleVoid(); }}
            disabled={!reason.trim() || isSubmitting}
            variant="destructive"
          >
            {isSubmitting ? "Voiding..." : "Void Invoice"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

