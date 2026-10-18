import { useState } from "react";
import {
  downloadPlatformSubscriptionInvoicePdf,
  resendPlatformSubscriptionInvoice,
} from "@/lib/api/financial";
import { useToast } from "@/hooks/useToast";
import type { Invoice } from "./InvoiceEditDialog";

export function usePlatformInvoiceOperations() {
  const { toast } = useToast();
  const [resendingId, setResendingId] = useState<string | null>(null);

  const resendInvoice = async (invoice: Invoice) => {
    setResendingId(invoice.id);
    try {
      const result = await resendPlatformSubscriptionInvoice(
        invoice.id,
        crypto.randomUUID()
      );
      toast(
        result.sent
          ? { title: `Invoice ${invoice.invoice_number} resent to ${invoice.tenant_name}` }
          : {
              title: `Invoice ${invoice.invoice_number} not sent`,
              description: result.message ?? "Email delivery is not available.",
              variant: "destructive",
            }
      );
    } catch {
      toast({
        title: `Failed to resend invoice ${invoice.invoice_number}`,
        variant: "destructive",
      });
    } finally {
      setResendingId(null);
    }
  };

  const downloadInvoice = async (invoice: Invoice) => {
    try {
      const url = await downloadPlatformSubscriptionInvoicePdf(invoice.id);
      const link = document.createElement("a");
      link.href = url;
      link.download = `${invoice.invoice_number}.pdf`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch {
      toast({
        title: `Failed to download invoice ${invoice.invoice_number}`,
        variant: "destructive",
      });
    }
  };

  return { downloadInvoice, resendInvoice, resendingId };
}
