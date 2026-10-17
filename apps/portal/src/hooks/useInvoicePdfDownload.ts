import { useState } from "react";
import { generateInvoicePDFViaEdge } from "@/lib/api/financial";
import { useToast } from "@/hooks/useToast";

/**
 * "Download this invoice as a PDF", with its in-flight flag and its failure
 * toast. Extracted from InvoiceDetail.tsx purely to keep that page under the
 * 300-line portal cap; behaviour is unchanged.
 *
 * The download is deliberately a no-op without an invoice id: the page reads
 * the id from the route (`/invoice/:id`), and a missing one means the route
 * did not match, not that the user asked for an empty PDF.
 */
export function useInvoicePdfDownload(
  invoiceId: string | undefined,
  invoiceNumber: string | undefined,
) {
  const { toast } = useToast();
  const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);

  const handleDownloadPdf = async () => {
    if (!invoiceId) return;
    setIsDownloadingPdf(true);
    try {
      const url = await generateInvoicePDFViaEdge(invoiceId);
      const link = document.createElement("a");
      link.href = url;
      link.download = `${invoiceNumber ?? "invoice"}.pdf`;
      link.click();
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Could not generate the PDF.";
      toast({
        title: "Download failed",
        description: message,
        variant: "destructive",
      });
    } finally {
      setIsDownloadingPdf(false);
    }
  };

  return { isDownloadingPdf, handleDownloadPdf };
}
