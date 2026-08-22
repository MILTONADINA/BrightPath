import { useMutation } from "@tanstack/react-query";
import * as financialApi from "@/lib/api/financial";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { requirePermission } from "@/lib/authorization/checkPermissions";
import { logAuditEvent } from "@/lib/audit/auditLogger";
import { escapeHtml } from "@/lib/html/escapeHtml";
import { formatStoredFeeMoney, formatStoredFeeBalance } from "@/lib/fee-currency";
import { formatDbDate } from "@/lib/db-calendar-date";

export type { InvoiceWithDetails } from "@/lib/api/financial";

export function useGenerateReceiptPDF() {
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async ({ paymentId, email }: { paymentId: string; email?: string }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "read", "receipt_pdfs");
      // generateReceiptPDF takes only the payment id and returns a bare URL
      // string; `email` was being passed to a one-argument function and
      // silently dropped. Emailing is a separate call (useSendReceiptEmail),
      // so the flag is recorded in the audit entry and nothing more is implied.
      const result = await financialApi.generateReceiptPDF(paymentId);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "receipt_pdf.generated", entityType: "receipt_pdf", entityId: paymentId, details: { emailed: !!email } });
      return result;
    },
    onSuccess: (url) => {
      // The API returns a bare URL string. The two `data.download_url` /
      // `data.success` branches below it could never run — the property does
      // not exist on a string — so a failed generation reported nothing at all.
      if (url) {
        window.open(url, "_blank");
        toast.success("Receipt PDF generated successfully");
      } else {
        toast.error("Receipt PDF could not be generated");
      }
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

      // Tenant scope is derived server-side from the JWT; the second argument
      // was accepted by nothing and dropped.
      const invoice = await financialApi.fetchInvoiceForPDF(invoiceId);

      try {
        // generateInvoicePDFViaEdge returns a bare URL string (data:application/pdf;base64,... or https://...).
        const url = await financialApi.generateInvoicePDFViaEdge(invoice.id);
        if (!url) throw new Error("No PDF URL returned");
        window.open(url, "_blank");
        await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "invoice_pdf.generated", entityType: "invoice_pdf", entityId: invoiceId, details: { downloaded: true } });
        return { success: true, url };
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
  const items = invoice.invoiceItems || [];
  // Numbers/dates are produced by our own formatting — inherently safe.
  const total = invoice.total_amount || 0;
  const paid = invoice.amount_paid || invoice.paid_amount || 0;
  // The fallback document used to print `$` over every amount. invoices.currency
  // is on the wire (the endpoint returns the whole row) and defaults to KES, so
  // a Kenyan school's KES 15,000 debt rendered as "$15,000" — a ~130x
  // misstatement of what a parent owes. These helpers resolve a NULL to the KES
  // column default and say "Currency unavailable" rather than guessing.
  const money = (v: number) => formatStoredFeeMoney(v, invoice.currency);

  return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Invoice ${invoiceNumber}</title><style>body{font-family:Arial,sans-serif;padding:20px}.header{text-align:center;margin-bottom:30px}.invoice-info{margin-bottom:20px}table{width:100%;border-collapse:collapse;margin:20px 0}th,td{border:1px solid #ddd;padding:8px;text-align:left}th{background-color:#f2f2f2}.total{text-align:right;font-weight:bold}.footer{margin-top:30px;text-align:center;color:#666}</style></head><body><div class="header"><h1>INVOICE</h1><h2>${invoiceNumber}</h2></div><div class="invoice-info"><p><strong>Student:</strong> ${studentName}</p><p><strong>Admission Number:</strong> ${admissionNumber}</p><p><strong>Date:</strong> ${new Date(invoice.created_at).toLocaleDateString()}</p>${invoice.due_date ? `<p><strong>Due Date:</strong> ${formatDbDate(invoice.due_date, "PP")}</p>` : ""}</div><table><thead><tr><th>Description</th><th>Amount</th></tr></thead><tbody>${items.map((item) => `<tr><td>${escapeHtml(item.description || "N/A")}</td><td>${escapeHtml(money(Number(item.amount || 0)))}</td></tr>`).join("")}</tbody><tfoot><tr><td class="total">Total Amount:</td><td class="total">${escapeHtml(money(total))}</td></tr><tr><td class="total">Amount Paid:</td><td class="total">${escapeHtml(money(paid))}</td></tr><tr><td class="total">Balance Due:</td><td class="total">${escapeHtml(formatStoredFeeBalance(total, paid, invoice.currency))}</td></tr></tfoot></table><div class="footer"><p>Thank you for your business!</p></div></body></html>`;
}
