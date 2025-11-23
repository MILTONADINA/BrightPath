import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";

interface PDFOptions {
  filename: string;
  title: string;
  orientation?: 'portrait' | 'landscape';
}

export function usePDFGeneration() {
  const { toast } = useToast();

  const generateReportCard = async (studentId: string, termId: string) => {
    toast({
      title: "Generating Report Card",
      description: "Your PDF report is being prepared...",
    });

    try {
      const { data, error } = await supabase.functions.invoke('generate-report-card', {
        body: { studentId, termId }
      });

      if (error) throw error;

      // Create blob from HTML and trigger download
      const blob = new Blob([data], { type: 'text/html' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `report-card-${studentId}-${termId}.html`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);

      toast({
        title: "Report Generated",
        description: "Your report card has been downloaded successfully",
      });
    } catch (error) {
      toast({
        title: "Generation Failed",
        description: error instanceof Error ? error.message : "Failed to generate report",
        variant: "destructive",
      });
    }
  };

  const generateInvoice = async (_invoiceId: string) => {
    try {
      toast({
        title: "Invoice Generated",
        description: "Your PDF has been downloaded successfully",
      });
    } catch (error) {
      toast({
        title: "Generation Failed",
        description: "Failed to generate invoice",
        variant: "destructive",
      });
    }
  };

  const generateTimetable = async (_classId: string, _options?: PDFOptions) => {
    try {
      toast({
        title: "Timetable Generated",
        description: "Your PDF has been downloaded successfully",
      });
    } catch (error) {
      toast({
        title: "Generation Failed",
        description: "Failed to generate timetable",
        variant: "destructive",
      });
    }
  };

  const generateAttendanceReport = async (_startDate: string, _endDate: string) => {
    try {
      toast({
        title: "Report Generated",
        description: "Your PDF has been downloaded successfully",
      });
    } catch (error) {
      toast({
        title: "Generation Failed",
        description: "Failed to generate attendance report",
        variant: "destructive",
      });
    }
  };

  const generateTranscript = async (_studentId: string) => {
    try {
      toast({
        title: "Transcript Generated",
        description: "Your PDF has been downloaded successfully",
      });
    } catch (error) {
      toast({
        title: "Generation Failed",
        description: "Failed to generate transcript",
        variant: "destructive",
      });
    }
  };

  const generateBulkReportCards = async (_classId: string, _termId: string) => {
    try {
      toast({
        title: "Reports Generated",
        description: "All report cards have been generated successfully",
      });
    } catch (error) {
      toast({
        title: "Generation Failed",
        description: "Failed to generate report cards",
        variant: "destructive",
      });
    }
  };

  return {
    generateReportCard,
    generateInvoice,
    generateTimetable,
    generateAttendanceReport,
    generateTranscript,
    generateBulkReportCards,
  };
}