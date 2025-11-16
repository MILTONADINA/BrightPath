/**
 * Void Invoice Dialog
 * Allows voiding invoices with reason requirement
 * Matches specification: "Void Invoice" button with reason requirement
 */

import { useState } from "react";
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
import { AlertTriangle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { useQueryClient } from "@tanstack/react-query";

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
      // Update invoice status to cancelled
      const { error: updateError } = await supabase
        .from("invoices")
        .update({
          status: "cancelled",
          metadata: {
            voided_reason: reason,
            voided_at: new Date().toISOString(),
          },
        })
        .eq("id", invoiceId);

      if (updateError) throw updateError;

      // Log audit event
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        const { data: profile } = await supabase
          .from("profiles")
          .select("tenant_id")
          .eq("id", user.id)
          .single();

        if (profile) {
          await supabase.from("audit_logs").insert({
            tenant_id: profile.tenant_id,
            user_id: user.id,
            action: "void_invoice",
            entity_type: "invoice",
            entity_id: invoiceId,
            metadata: {
              invoice_number: invoiceNumber,
              reason,
            },
          });
        }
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
          <AlertTriangle className="h-4 w-4" />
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

