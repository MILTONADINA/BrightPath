import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { downloadDayLabel } from "@/lib/utils/download";
import { useAuth } from "@/contexts/AuthContext";
import {
  fetchStudentsForStatements,
  fetchStudentStatement,
} from "@/lib/api/financial";
import { toast } from "sonner";
import { buildStatementHTML } from "./buildStatementHTML";

export function useStatementGeneration() {
  const { profile } = useAuth();
  const [showStatementDialog, setShowStatementDialog] = useState(false);
  const [selectedStudent, setSelectedStudent] = useState<string>("");
  const [isGeneratingStatement, setIsGeneratingStatement] = useState(false);

  const {
    data: students,
    isLoading: isLoadingStudents,
    error: studentsError,
    refetch: refetchStudents,
  } = useQuery({
    queryKey: ["students-for-statements", profile?.school_id],
    queryFn: () => fetchStudentsForStatements(profile!.school_id!),
    enabled: !!profile?.school_id,
  });

  const {
    data: statementData,
    isLoading: isLoadingStatement,
    error: statementError,
    refetch: refetchStatement,
  } = useQuery({
    queryKey: ["student-statement", selectedStudent],
    queryFn: async () => {
      if (!selectedStudent) return null;
      const result = await fetchStudentStatement(selectedStudent);
      return {
        invoices: result.invoices || [],
        payments: result.payments || [],
        summary: {
          totalInvoiced: result.summary.totalInvoiced,
          totalPaid: result.summary.totalPaid,
          totalOutstanding: result.summary.totalOutstanding,
          byCurrency: result.summary.byCurrency,
        },
      };
    },
    enabled: !!selectedStudent && !!profile?.school_id,
  });

  const handleGenerateStatementPDF = async () => {
    if (!selectedStudent || !statementData) {
      toast.error("Please select a student");
      return;
    }

    setIsGeneratingStatement(true);
    try {
      const student = students?.find((s) => s.id === selectedStudent);
      if (!student) {
        toast.error("Student not found");
        return;
      }

      const htmlContent = buildStatementHTML(student, statementData);

      const blob = new Blob([htmlContent], { type: "text/html" });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `statement_${student.admission_number || student.id}_${
        downloadDayLabel()
      }.html`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      const printWindow = window.open(url, "_blank");
      if (printWindow) {
        printWindow.onload = () => {
          printWindow.print();
          window.URL.revokeObjectURL(url);
        };
      } else {
        window.URL.revokeObjectURL(url);
      }

      toast.success(
        "Statement generated successfully. Use browser print to save as PDF."
      );
      setShowStatementDialog(false);
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : "Failed to generate statement";
      const { prodConsole } = await import("@/lib/production-logger");
      prodConsole.error("Failed to generate statement:", error);
      toast.error(`Failed to generate statement: ${errorMessage}`);
    } finally {
      setIsGeneratingStatement(false);
    }
  };

  return {
    showStatementDialog,
    setShowStatementDialog,
    selectedStudent,
    setSelectedStudent,
    isGeneratingStatement,
    isLoadingStudents,
    isLoadingStatement,
    students,
    studentsError,
    refetchStudents,
    statementData,
    statementError,
    refetchStatement,
    handleGenerateStatementPDF,
  };
}
