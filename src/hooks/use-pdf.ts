import { useMutation } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { Database } from "@/integrations/supabase/types";

type Invoice = Database["public"]["Tables"]["invoices"]["Row"];
type InvoiceItem = Database["public"]["Tables"]["invoice_items"]["Row"];

interface InvoiceForHTML extends Omit<Invoice, "due_date"> {
    invoice_number: string;
    created_at: string;
    due_date?: string | null;
    total_amount: number;
    amount_paid: number | null; // Changed from paid_amount to match DB column
    students?: {
        admission_number: string;
        profiles?: {
            full_name: string;
        } | null;
    } | null;
    invoice_items?: InvoiceItem[];
}

export function useGenerateReceiptPDF() {
    return useMutation({
        mutationFn: async ({ paymentId, email }: { paymentId: string; email?: string }) => {
            const { data, error } = await supabase.functions.invoke("generate-receipt-pdf", {
                body: {
                    paymentId,
                    email,
                },
            });

            if (error) throw error;
            return data;
        },
        onSuccess: (data) => {
            if (data?.download_url) {
                window.open(data.download_url, "_blank");
                toast.success("Receipt PDF generated successfully");
            } else if (data?.success) {
                toast.success("Receipt generated successfully");
            }
        },
        onError: (error: Error) => {
            toast.error(`Failed to generate receipt: ${error.message}`);
        },
    });
}

export function useSendReceiptEmail() {
    return useMutation({
        mutationFn: async ({ paymentId, recipientId }: { paymentId: string; recipientId: string }) => {
            // First generate the receipt, then send via email
            const { data: receiptData, error: receiptError } = await supabase.functions.invoke("generate-receipt-pdf", {
                body: {
                    paymentId,
                },
            });

            if (receiptError) throw receiptError;

            // Send email with receipt
            const { data: emailData, error: emailError } = await supabase.functions.invoke("send-email", {
                body: {
                    recipientId,
                    templateName: "payment_receipt",
                    variables: {
                        receipt_number: receiptData?.receipt?.receipt_number || "N/A",
                        payment_amount: receiptData?.receipt?.amount?.toLocaleString() || "N/A",
                        payment_date: receiptData?.receipt?.payment_date || new Date().toLocaleDateString(),
                    },
                },
            });

            if (emailError) throw emailError;
            return emailData;
        },
        onSuccess: () => {
            toast.success("Receipt sent via email");
        },
        onError: (error: Error) => {
            toast.error(`Failed to send receipt email: ${error.message}`);
        },
    });
}

export function useGenerateInvoicePDF() {
    const { profile } = useAuth();

    return useMutation({
        mutationFn: async (invoiceId: string) => {
            if (!profile?.tenant_id) {
                throw new Error("User profile is not fully loaded");
            }

            // Fetch invoice details
            const { data: invoice, error: invoiceError } = await supabase
                .from("invoices")
                .select(`
          *,
          students (
            admission_number,
            profiles (full_name, email)
          ),
          invoice_items (*)
        `)
                .eq("id", invoiceId)
                .eq("tenant_id", profile.tenant_id)
                .single();

            if (invoiceError) throw invoiceError;
            if (!invoice) throw new Error("Invoice not found");

            // Generate PDF using edge function or client-side
            try {
                const { data, error } = await supabase.functions.invoke("generate-pdf-report", {
                    body: {
                        type: "invoice",
                        invoiceId: invoice.id,
                    },
                });

                if (error) {
                    // Fallback: generate simple PDF client-side
                    const htmlContent = generateInvoiceHTML(invoice);
                    const blob = new Blob([htmlContent], { type: "text/html" });
                    const url = URL.createObjectURL(blob);
                    window.open(url, "_blank");
                    return { success: true, url };
                }

                if (data?.pdfUrl) {
                    window.open(data.pdfUrl, "_blank");
                } else if (data?.pdf) {
                    // Base64 PDF
                    const byteCharacters = atob(data.pdf);
                    const byteNumbers = new Array(byteCharacters.length);
                    for (let i = 0; i < byteCharacters.length; i++) {
                        byteNumbers[i] = byteCharacters.charCodeAt(i);
                    }
                    const byteArray = new Uint8Array(byteNumbers);
                    const blob = new Blob([byteArray], { type: "application/pdf" });
                    const url = URL.createObjectURL(blob);
                    window.open(url, "_blank");
                }

                return data;
            } catch (err) {
                // Fallback: generate simple HTML invoice
                const htmlContent = generateInvoiceHTML(invoice);
                const blob = new Blob([htmlContent], { type: "text/html" });
                const url = URL.createObjectURL(blob);
                window.open(url, "_blank");
                return { success: true, url };
            }
        },
        onSuccess: () => {
            toast.success("Invoice PDF generated successfully");
        },
        onError: (error: Error) => {
            toast.error(`Failed to generate invoice PDF: ${error.message}`);
        },
    });
}

function generateInvoiceHTML(invoice: InvoiceForHTML): string {
    const studentName = invoice.students?.profiles?.full_name || "N/A";
    const admissionNumber = invoice.students?.admission_number || "N/A";
    const items = invoice.invoice_items || [];
    const total = invoice.total_amount || 0;
    const paid = invoice.amount_paid || 0;
    const balance = total - paid;

    return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>Invoice ${invoice.invoice_number}</title>
  <style>
    body { font-family: Arial, sans-serif; padding: 20px; }
    .header { text-align: center; margin-bottom: 30px; }
    .invoice-info { margin-bottom: 20px; }
    table { width: 100%; border-collapse: collapse; margin: 20px 0; }
    th, td { border: 1px solid #ddd; padding: 8px; text-align: left; }
    th { background-color: #f2f2f2; }
    .total { text-align: right; font-weight: bold; }
    .footer { margin-top: 30px; text-align: center; color: #666; }
  </style>
</head>
<body>
  <div class="header">
    <h1>INVOICE</h1>
    <h2>${invoice.invoice_number}</h2>
  </div>
  <div class="invoice-info">
    <p><strong>Student:</strong> ${studentName}</p>
    <p><strong>Admission Number:</strong> ${admissionNumber}</p>
    <p><strong>Date:</strong> ${new Date(invoice.created_at).toLocaleDateString()}</p>
    ${invoice.due_date ? `<p><strong>Due Date:</strong> ${new Date(invoice.due_date).toLocaleDateString()}</p>` : ""}
  </div>
  <table>
    <thead>
      <tr>
        <th>Description</th>
        <th>Amount</th>
      </tr>
    </thead>
    <tbody>
      ${items.map((item: InvoiceItem) => `
        <tr>
          <td>${item.description || "N/A"}</td>
          <td>$${Number(item.amount || 0).toLocaleString()}</td>
        </tr>
      `).join("")}
    </tbody>
    <tfoot>
      <tr>
        <td class="total">Total Amount:</td>
        <td class="total">$${total.toLocaleString()}</td>
      </tr>
      <tr>
        <td class="total">Amount Paid:</td>
        <td class="total">$${paid.toLocaleString()}</td>
      </tr>
      <tr>
        <td class="total">Balance Due:</td>
        <td class="total">$${balance.toLocaleString()}</td>
      </tr>
    </tfoot>
  </table>
  <div class="footer">
    <p>Thank you for your business!</p>
  </div>
</body>
</html>
  `;
}
