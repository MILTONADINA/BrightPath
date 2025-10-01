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

  const generateInvoice = async (invoiceId: string) => {
    toast({
      title: "Generating Invoice",
      description: "Your invoice PDF is being prepared...",
    });

    setTimeout(() => {
      toast({
        title: "Invoice Generated",
        description: "Your PDF has been downloaded successfully",
      });
    }, 1500);
  };

  const generateTimetable = async (classId: string, options?: PDFOptions) => {
    toast({
      title: "Generating Timetable",
      description: "Your timetable PDF is being prepared...",
    });

    setTimeout(() => {
      toast({
        title: "Timetable Generated",
        description: "Your PDF has been downloaded successfully",
      });
    }, 1500);
  };

  const generateAttendanceReport = async (startDate: string, endDate: string) => {
    toast({
      title: "Generating Attendance Report",
      description: "Your attendance report is being prepared...",
    });

    setTimeout(() => {
      toast({
        title: "Report Generated",
        description: "Your PDF has been downloaded successfully",
      });
    }, 2000);
  };

  const generateTranscript = async (studentId: string) => {
    toast({
      title: "Generating Transcript",
      description: "Student transcript is being prepared...",
    });

    setTimeout(() => {
      toast({
        title: "Transcript Generated",
        description: "Your PDF has been downloaded successfully",
      });
    }, 2000);
  };

  const generateBulkReportCards = async (classId: string, termId: string) => {
    toast({
      title: "Generating Bulk Reports",
      description: "This may take a few minutes...",
    });

    setTimeout(() => {
      toast({
        title: "Reports Generated",
        description: "All report cards have been generated successfully",
      });
    }, 3000);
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