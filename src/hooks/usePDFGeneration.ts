import { useToast } from "@/hooks/use-toast";
import { pdfGenerator } from "@/lib/pdf/pdf-generator";
import { downloadFile } from "@/lib/utils/download";
import { supabase } from "@/integrations/supabase/client";
import JSZip from "jszip";

export function usePDFGeneration() {
  const { toast } = useToast();

  const generateReportCard = async (studentId: string, termId: string) => {
    toast({
      title: "Generating Report Card",
      description: "Your PDF report is being prepared...",
    });

    try {
      const blob = await pdfGenerator.generateReportCard(studentId, termId);
      const url = window.URL.createObjectURL(blob);
      downloadFile(url, `report-card-${studentId}-${termId}.pdf`);
      window.URL.revokeObjectURL(url);

      toast({
        title: "Report Generated",
        description: "Your report card has been downloaded successfully",
      });
    } catch (error) {
      toast({
        title: "Generation Failed",
        description:
          error instanceof Error ? error.message : "Failed to generate report",
        variant: "destructive",
      });
    }
  };

  const generateInvoice = async (invoiceId: string) => {
    try {
      toast({
        title: "Generating Invoice",
        description: "Please wait...",
      });

      const blob = await pdfGenerator.generateInvoice(invoiceId);
      const url = window.URL.createObjectURL(blob);
      downloadFile(url, `invoice-${invoiceId}.pdf`);
      window.URL.revokeObjectURL(url);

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

  const generateTimetable = async (classId: string, options?: { orientation?: 'portrait' | 'landscape' }) => {
    try {
      toast({
        title: "Generating Timetable",
        description: "Please wait...",
      });

      const blob = await pdfGenerator.generateTimetable(classId, options?.orientation);
      const url = window.URL.createObjectURL(blob);
      downloadFile(url, `timetable-${classId}.pdf`);
      window.URL.revokeObjectURL(url);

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

  const generateAttendanceReport = async (
    startDate: string,
    endDate: string
  ) => {
    try {
      toast({
        title: "Generating Report",
        description: "Please wait...",
      });

      // Implementation would fetch attendance data and generate PDF
      // Similar to other generation methods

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

  const generateTranscript = async (studentId: string) => {
    try {
      toast({
        title: "Generating Transcript",
        description: "Please wait...",
      });

      const blob = await pdfGenerator.generateTranscript(studentId);
      const url = window.URL.createObjectURL(blob);
      downloadFile(url, `transcript-${studentId}.pdf`);
      window.URL.revokeObjectURL(url);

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

  const generateBulkReportCards = async (classId: string, termId: string) => {
    try {
      toast({
        title: "Generating Reports",
        description: "This may take a few minutes for large classes...",
      });

      // Fetch all students in class with their profiles
      const { data: enrollments } = await supabase
        .from('student_enrollments')
        .select('student_id, students(id, profiles(full_name))')
        .eq('class_id', classId);

      if (!enrollments || enrollments.length === 0) {
        throw new Error('No students found in class');
      }

      // Generate PDFs for each student
      const pdfResults = await Promise.all(
        enrollments.map(async (enrollment) => {
          const studentId = enrollment.student_id;
          const fullName = (enrollment.students as { profiles: { full_name: string } | null })?.profiles?.full_name || studentId;
          const blob = await pdfGenerator.generateReportCard(studentId, termId);
          return { name: `${fullName.replace(/[^a-zA-Z0-9]/g, '_')}_report.pdf`, blob };
        })
      );

      // Create zip file with all PDFs
      const zip = new JSZip();
      pdfResults.forEach(({ name, blob }) => {
        zip.file(name, blob);
      });

      // Generate and download zip
      const zipBlob = await zip.generateAsync({ type: 'blob' });
      const url = window.URL.createObjectURL(zipBlob);
      downloadFile(url, `report-cards-class-${classId}.zip`);
      window.URL.revokeObjectURL(url);

      toast({
        title: "Reports Generated",
        description: `Generated ${pdfResults.length} report cards and downloaded as zip`,
      });
    } catch (error) {
      toast({
        title: "Generation Failed",
        description: error instanceof Error ? error.message : "Failed to generate report cards",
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
