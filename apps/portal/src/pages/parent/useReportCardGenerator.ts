import DOMPurify from "dompurify";
import { toast } from "sonner";
import { supabase } from "@/lib/api/supabase";

export function useReportCardGenerator() {
  const generateReportCard = async (selectedChildId: string | undefined, selectedTermId: string | undefined) => {
    if (!selectedChildId || !selectedTermId) {
      toast.error("Please select a child and term");
      return;
    }

    toast.info("Generating report card...");

    try {
      const { data, error } = await supabase.functions.invoke(
        "generate-report-card",
        { body: { studentId: selectedChildId, termId: selectedTermId } }
      );
      if (error) throw error;

      // Sanitize the server-rendered report card HTML before writing it to a
      // new window. The regex-only strip previously left other XSS vectors
      // (event handlers, <img onerror>, <iframe>, etc.) intact.
      const sanitized = DOMPurify.sanitize(data as string, {
        WHOLE_DOCUMENT: true,
      });

      const printWindow = window.open("", "_blank");
      if (printWindow) {
        printWindow.document.write(sanitized);
        printWindow.document.close();
        toast.success("Report card generated successfully");
      } else {
        const blob = new Blob([sanitized], { type: "text/html" });
        const url = URL.createObjectURL(blob);
        const { downloadFile } = await import("@/lib/utils/download");
        downloadFile(url, `report-card-${selectedChildId}.html`);
        URL.revokeObjectURL(url);
        toast.success("Report card downloaded");
      }
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      toast.error(`Failed to generate report card: ${errorMessage}`);
    }
  };

  return { generateReportCard };
}
