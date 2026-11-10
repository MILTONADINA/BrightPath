import { CLIENT_ROW_EXPORT_ADMITTED } from "@/lib/release/clientRowExport";
import { toast } from "sonner";
import { generateReportCard as fetchReportCardPdf } from "@/lib/api/grades/core";
import { downloadFile } from "@/lib/utils/download";

export function useReportCardGenerator() {
  const generateReportCard = async (selectedChildId: string | undefined, selectedTermId: string | undefined) => {
    if (!CLIENT_ROW_EXPORT_ADMITTED) return;
    if (!selectedChildId || !selectedTermId) {
      toast.error("Please select a child and term");
      return;
    }

    toast.info("Generating report card...");

    try {
      const blob = await fetchReportCardPdf(selectedChildId, selectedTermId);
      const url = URL.createObjectURL(blob);
      downloadFile(url, `report-card-${selectedChildId}.pdf`);
      URL.revokeObjectURL(url);
      toast.success("Report card downloaded");
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      toast.error(`Failed to generate report card: ${errorMessage}`);
    }
  };

  return { generateReportCard };
}
