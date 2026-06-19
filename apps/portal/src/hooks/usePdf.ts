import { useMutation } from "@tanstack/react-query";
import * as financialApi from "@/lib/api/financial";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { requirePermission } from "@/lib/authorization/checkPermissions";
import { logAuditEvent } from "@/lib/audit/auditLogger";
import { escapeHtml } from "@/lib/html/escapeHtml";

export type { InvoiceWithDetails } from "@/lib/api/financial";

export function useGenerateReceiptPDF() {
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async ({ paymentId, email }: { paymentId: string; email?: string }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "read", "receipt_pdfs");
      const result = await financialApi.generateReceiptPDF(paymentId, email);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "receipt_pdf.generated", entityType: "receipt_pdf", entityId: paymentId, details: { emailed: !!email } });
      return result;
    },
    onSuccess: (data) => {
      if (data?.download_url) { window.open(data.download_url, "_blank"); toast.success("Receipt PDF generated successfully"); }
      else if (data?.success) toast.success("Receipt generated successfully");
    },
    onError: (error: Error) => { toast.error(`Failed to generate receipt: ${error.message}`); },
  });
}

export function useSendReceiptEmail() {
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async ({ paymentId, recipientId }: { paymentId: string; recipientId: string }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "create", "receipt_emails");
      const result = await financialApi.sendReceiptEmail(paymentId, recipientId);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "receipt.emailed", entityType: "receipt_email", entityId: paymentId, details: { recipientId } });
      return result;
    },
    onSuccess: () => { toast.success("Receipt sent via email"); },
    onError: (error: Error) => { toast.error(`Failed to send receipt email: ${error.message}`); },
  });
}

export function useGenerateInvoicePDF() {
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (invoiceId: string) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "read", "invoice_pdfs");

      const invoice = await financialApi.fetchInvoiceForPDF(invoiceId, profile.tenant_id);

      try {
        const data = await financialApi.generateInvoicePDFViaEdge(invoice.id);
        if (data?.pdfUrl) window.open(data.pdfUrl, "_blank");
        else if (data?.pdf) {
          const byteCharacters = atob(data.pdf);
          const byteNumbers = new Array(byteCharacters.length);
          for (let i = 0; i < byteCharacters.length; i++) byteNumbers[i] = byteCharacters.charCodeAt(i);
          const byteArray = new Uint8Array(byteNumbers);
          const blob = new Blob([byteArray], { type: "application/pdf" });
          const url = URL.createObjectURL(blob);
          window.open(url, "_blank");
        }
        await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "invoice_pdf.generated", entityType: "invoice_pdf", entityId: invoiceId, details: { downloaded: true } });
        return data;
      } catch {
        const htmlContent = generateInvoiceHTML(invoice);
        const blob = new Blob([htmlContent], { type: "text/html" });
        const url = URL.createObjectURL(blob);
        window.open(url, "_blank");
        await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "invoice_pdf.generated_fallback", entityType: "invoice_pdf", entityId: invoiceId, details: { fallback: true } });
        return { success: true, url };
      }
    },
    onSuccess: () => { toast.success("Invoice PDF generated successfully"); },
    onError: (error: Error) => { toast.error(`Failed to generate invoice PDF: ${error.message}`); },
  });
}

// Exported for regression testing of HTML-escaping (XSS prevention).
export function generateInvoiceHTML(
  invoice: financialApi.InvoiceWithDetails
): string {
  // Untrusted, DB-sourced free-text values — must be HTML-escaped before
  // interpolation to prevent stored XSS in the blob-rendered document.
  const invoiceNumber = escapeHtml(invoice.invoice_number);
  const studentName = escapeHtml(invoice.students?.profiles?.full_name || "N/A");
  const admissionNumber = escapeHtml(
    invoice.students?.admission_number || "N/A"
  );
  const items = invoice.invoice_items || [];
  // Numbers/dates are produced by our own formatting — inherently safe.
  const total = invoice.total_amount || 0;
  const paid = invoice.amount_paid || invoice.paid_amount || 0;
  const balance = total - paid;

  return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Invoice ${invoiceNumber}</title><style>body{font-family:Arial,sans-serif;padding:20px}.header{text-align:center;margin-bottom:30px}.invoice-info{margin-bottom:20px}table{width:100%;border-collapse:collapse;margin:20px 0}th,td{border:1px solid #ddd;padding:8px;text-align:left}th{background-color:#f2f2f2}.total{text-align:right;font-weight:bold}.footer{margin-top:30px;text-align:center;color:#666}</style></head><body><div class="header"><h1>INVOICE</h1><h2>${invoiceNumber}</h2></div><div class="invoice-info"><p><strong>Student:</strong> ${studentName}</p><p><strong>Admission Number:</strong> ${admissionNumber}</p><p><strong>Date:</strong> ${new Date(invoice.created_at).toLocaleDateString()}</p>${invoice.due_date ? `<p><strong>Due Date:</strong> ${new Date(invoice.due_date).toLocaleDateString()}</p>` : ""}</div><table><thead><tr><th>Description</th><th>Amount</th></tr></thead><tbody>${items.map((item) => `<tr><td>${escapeHtml(item.description || "N/A")}</td><td>$${Number(item.amount || 0).toLocaleString()}</td></tr>`).join("")}</tbody><tfoot><tr><td class="total">Total Amount:</td><td class="total">$${total.toLocaleString()}</td></tr><tr><td class="total">Amount Paid:</td><td class="total">$${paid.toLocaleString()}</td></tr><tr><td class="total">Balance Due:</td><td class="total">$${balance.toLocaleString()}</td></tr></tfoot></table><div class="footer"><p>Thank you for your business!</p></div></body></html>`;
}
