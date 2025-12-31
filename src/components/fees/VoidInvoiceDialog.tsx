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
import { useToast } from "@/hooks/use-toast";
import { backendApi } from "@/lib/backend-api";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";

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
  const { profile } = useAuth();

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
      // Update invoice status via API
      await backendApi.put(`/invoices/${invoiceId}`, {
        status: "cancelled",
        metadata: {
          voided_reason: reason,
          voided_at: new Date().toISOString(),
        },
      });

      // Log audit event via API
      if (profile?.tenant_id) {
        await backendApi.post('/audit-logs', {
          tenant_id: profile.tenant_id,
          user_id: profile.id,
          action: "void_invoice",
          entity_type: "invoice",
          entity_id: invoiceId,
          metadata: {
            invoice_number: invoiceNumber,
            reason,
          },
        });
      }

      queryClient.invalidateQueries({ queryKey: ["invoices"] });
      queryClient.invalidateQueries({ queryKey: ["invoice", invoiceId] });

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
          <WarningIcon className="h-4 w-4" />
          <AlertDescription>
            Voiding an invoice will cancel it and remove it from active invoices. Any payments
            associated with this invoice will remain in the system but will be marked as orphaned.
          </AlertDescription>
        </Alert>

        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <Label htmlFor="reason">
              Reason for Voiding <span className="text-destructive">*</span>
            </Label>
            <Textarea
              id="reason"
              placeholder="e.g., Duplicate invoice, incorrect amount, student withdrawn..."
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              rows={4}
              required
            />
            <p className="text-xs text-muted-foreground">
              This reason will be recorded in the audit log.
            </p>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button
            onClick={handleVoid}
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

