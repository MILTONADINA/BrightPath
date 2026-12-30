import { useToast } from "@/hooks/useToast";
import type { ReportCardSections } from "@/lib/pdf/pdf-generator";

/**
 * Feature 52 FR-020: what may be issued and exported as a browser-built
 * document is not approved, so each call only says so. Nothing is read, built
 * or downloaded in the browser.
 */
export function usePDFGeneration() {
  const { toast } = useToast();

  const unavailable = async (name: string) => {
    toast({
      title: "Export not available",
      description: `${name} export is not available here. It waits for approval of what may be issued and exported.`,
      variant: "destructive",
    });
  };

  return {
    generateReportCard: (_studentId: string, _termId: string) => unavailable("Report card"),
    generateInvoice: (_invoiceId: string) => unavailable("Invoice"),
    generateTimetable: (_classId: string, _options?: { orientation?: 'portrait' | 'landscape' }) =>
      unavailable("Timetable"),
    generateAttendanceReport: (_startDate: string, _endDate: string) => unavailable("Attendance report"),
    generateTranscript: (_studentId: string) => unavailable("Transcript"),
    generateBulkReportCards: (_classId: string, _termId: string, _sections: ReportCardSections) =>
      unavailable("Bulk report card"),
  };
}
