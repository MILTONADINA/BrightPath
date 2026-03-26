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
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "invoice_pdf.generated", entityType: "invoice_pdf", entityId: invoiceId, details: { downloaded: true } });
      return result;
    },
    onSuccess: (data) => { if (data?.pdfUrl) window.open(data.pdfUrl, "_blank"); toast.success("Invoice PDF generated successfully"); },
    onError: (error: Error) => { toast.error(`Failed to generate PDF: ${error.message}`); },
  });

  const generateAndEmailPDF = useMutation({
    mutationFn: async ({ invoiceId, email }: { invoiceId: string; email: string }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "create", "invoice_pdf_emails");
      const result = await reportsApi.generateAndEmailInvoicePDF(invoiceId, email);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "invoice_pdf.emailed", entityType: "invoice_pdf", entityId: invoiceId, details: { email } });
      return result;
    },
    onSuccess: () => { toast.success("Invoice PDF sent via email"); },
    onError: (error: Error) => { toast.error(`Failed to send PDF: ${error.message}`); },
  });

  return { generatePDF, generateAndEmailPDF };
}
