import { useMutation } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client.ts";
import { toast } from "sonner";

export function usePDFInvoiceGeneration() {
  const generatePDF = useMutation({
    mutationFn: async (invoiceId: string) => {
      const { data, error } = await supabase.functions.invoke(
        "generate-subscription-invoice-pdf",
        {
          body: { invoiceId },
        }
      );

      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      // Download the PDF
      if (data?.pdfUrl) {
        window.open(data.pdfUrl, "_blank");
      }
      toast.success("Invoice PDF generated successfully");
    },
    onError: (error: Error) => {
      toast.error(`Failed to generate PDF: ${error.message}`);
    },
  });

  const generateAndEmailPDF = useMutation({
    mutationFn: async ({ invoiceId, email }: { invoiceId: string; email: string }) => {
      const { data, error } = await supabase.functions.invoke(
        "generate-subscription-invoice-pdf",
        {
          body: { invoiceId, email },
        }
      );

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      toast.success("Invoice PDF sent via email");
    },
    onError: (error: Error) => {
      toast.error(`Failed to send PDF: ${error.message}`);
    },
  });

  return {
    generatePDF,
    generateAndEmailPDF,
  };
}
