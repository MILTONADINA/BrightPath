import { useMutation } from "@tanstack/react-query";
import * as reportsApi from "@/lib/api/reports";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { requirePermission } from "@/lib/authorization/checkPermissions";
import { logAuditEvent } from "@/lib/audit/auditLogger";

export type { PDFGenerationResult } from "@/lib/api/reports";

export function usePDFInvoiceGeneration() {
  const { profile } = useAuth();

  const generatePDF = useMutation({
    mutationFn: async (invoiceId: string) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "read", "invoice_pdfs");
      const result = await reportsApi.generateSubscriptionInvoicePDF(invoiceId);
      if (!result?.url) throw new Error("Invoice PDF not available");
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "invoice_pdf.generated", entityType: "invoice_pdf", entityId: invoiceId, details: { downloaded: true } });
      return { ...result, invoiceId };
    },
    onSuccess: (data) => {
      const href = data.url ?? data.pdfUrl;
      if (href) {
        const a = document.createElement("a");
        a.href = href;
        a.download = `invoice-${data.invoiceId}.pdf`;
        a.click();
      }
      toast.success("Invoice PDF downloaded");
    },
    onError: (error: Error) => { toast.error(`Failed to generate PDF: ${error.message}`); },
  });

  const generateAndEmailPDF = useMutation({
    mutationFn: async ({ invoiceId, sendOperationId }: { invoiceId: string; sendOperationId: string }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "create", "invoice_pdf_emails");
      // Recipient is resolved server-side from the tenant's billing email.
      const result = await reportsApi.generateAndEmailInvoicePDF(invoiceId, sendOperationId);
      if (!result?.sent) throw new Error(result?.message ?? "Email could not be sent");
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "invoice_pdf.emailed", entityType: "invoice_pdf", entityId: invoiceId, details: { recipientSource: 'tenant_billing_contact', serverConfirmedSent: true } });
      return result;
    },
    onSuccess: () => { toast.success("Invoice emailed to your billing contact"); },
    onError: (error: Error) => { toast.error(`Failed to send PDF: ${error.message}`); },
  });

  return { generatePDF, generateAndEmailPDF };
}
