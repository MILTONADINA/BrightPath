import { format } from "date-fns";
import { exportToExcel } from "./excelCore";
import { neutralizeSpreadsheetValue } from "@/lib/spreadsheet-safe";
import { formatDbDate } from "@/lib/db-calendar-date";

/**
 * Export grades to Excel
 */
export async function exportGrades(grades: unknown[], assessmentName?: string) {
  const data = (
    grades as Array<{
      students?: {
        admission_number?: string;
        profiles?: { full_name?: string };
      };
      assessments?: {
        courses?: { name?: string; code?: string };
        name?: string;
        assessment_type?: string;
        total_marks?: number;
        terms?: { name?: string };
      };
      score: number;
      grade?: string;
      remarks?: string;
      submitted_at?: string;
    }>
  ).map((grade, index) => ({
    "No.": index + 1,
    "Admission Number": grade.students?.admission_number || "N/A",
    "Student Name": grade.students?.profiles?.full_name || "N/A",
    Course: grade.assessments?.courses?.name || "N/A",
    "Course Code": grade.assessments?.courses?.code || "N/A",
    Assessment: grade.assessments?.name || "N/A",
    "Assessment Type": grade.assessments?.assessment_type || "N/A",
    Score: grade.score,
    "Total Marks": grade.assessments?.total_marks || 0,
    Percentage: (
      (grade.score / (grade.assessments?.total_marks || 1)) *
      100
    ).toFixed(2),
    Grade: grade.grade || "",
    Remarks: grade.remarks || "",
    Term: grade.assessments?.terms?.name || "N/A",
    "Submitted Date": grade.submitted_at
      ? format(new Date(grade.submitted_at), "yyyy-MM-dd")
      : "N/A",
  }));

  const fileName = assessmentName
    ? `grades_${assessmentName.replace(/\s+/g, "_").toLowerCase()}`
    : "grades";
  await exportToExcel(data, fileName, "Grades");
}

/**
 * Export assessment grades with statistics
 */
export async function exportAssessmentGrades(
  grades: unknown[],
  assessment: {
    name: string;
    courses?: { name?: string };
    class_sections?: { name?: string };
    terms?: { name?: string };
    assessment_type: string;
    total_marks: number;
    date?: string;
  },
  stats?: {
    average: number;
    highest: number;
    lowest: number;
    passed: number;
    failed: number;
  }
) {
  const { Workbook } = await import("exceljs");
  const workbook = new Workbook();

  // Add grades sheet
  const gradesSheet = workbook.addWorksheet("Grades");
  const gradesData = (
    grades as Array<{
      students?: {
        admission_number?: string;
        profiles?: { full_name?: string };
      };
      score: number;
      grade?: string;
      remarks?: string;
    }>
  ).map((grade, index) => ({
    "No.": index + 1,
    "Admission Number": grade.students?.admission_number || "N/A",
    "Student Name": grade.students?.profiles?.full_name || "N/A",
    Score: grade.score,
    Grade: grade.grade || "",
    Remarks: grade.remarks || "",
  }));

  if (gradesData.length > 0) {
    gradesSheet.addRow(Object.keys(gradesData[0]));
    gradesData.forEach((row) =>
      gradesSheet.addRow(Object.values(row).map(neutralizeSpreadsheetValue))
    );
  }

  // Add summary sheet if stats provided
  if (stats) {
    const summarySheet = workbook.addWorksheet("Summary");
    const summaryData = [
      ["Field", "Value"],
      ["Assessment", assessment.name],
      ["Course", assessment.courses?.name || "N/A"],
      ["Class", assessment.class_sections?.name || "N/A"],
      ["Term", assessment.terms?.name || "N/A"],
      ["Type", assessment.assessment_type],
      ["Total Marks", assessment.total_marks],
      [
        "Date",
        assessment.date
          ? formatDbDate(assessment.date, "yyyy-MM-dd")
          : "N/A",
      ],
      ["", ""],
      ["Total Students", grades.length],
      ["Average Score", stats.average.toFixed(2)],
      ["Highest Score", stats.highest],
      ["Lowest Score", stats.lowest],
      ["Passed", stats.passed],
      ["Failed", stats.failed],
      ["Pass Rate", `${((stats.passed / grades.length) * 100).toFixed(1)}%`],
    ];
    summaryData.forEach((row) =>
      summarySheet.addRow(row.map(neutralizeSpreadsheetValue))
    );
  }

  // Generate file
  const timestamp = format(new Date(), "yyyy-MM-dd_HHmmss");
  const fileName = `${assessment.name
    .replace(/\s+/g, "_")
    .toLowerCase()}_${timestamp}.xlsx`;

  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Export student report card to Excel
 */
export async function exportStudentReport(
  studentName: string,
  grades: unknown[],
  _stats?: Record<string, unknown>
) {
  const data = (
    grades as Array<{
      assessments?: {
        courses?: { name?: string; code?: string };
        name?: string;
        assessment_type?: string;
        total_marks?: number;
        terms?: { name?: string };
        date?: string;
      };
      score: number;
      grade?: string;
      remarks?: string;
    }>
  ).map((grade) => ({
    Course: grade.assessments?.courses?.name || "N/A",
    "Course Code": grade.assessments?.courses?.code || "N/A",
    Assessment: grade.assessments?.name || "N/A",
    Type: grade.assessments?.assessment_type || "N/A",
    Score: grade.score,
    "Total Marks": grade.assessments?.total_marks || 0,
    Percentage: (
      (grade.score / (grade.assessments?.total_marks || 1)) *
      100
    ).toFixed(2),
    Grade: grade.grade || "",
    Remarks: grade.remarks || "",
    Term: grade.assessments?.terms?.name || "N/A",
    Date: grade.assessments?.date
      ? formatDbDate(grade.assessments.date, "yyyy-MM-dd")
      : "N/A",
  }));

  const fileName = `report_${studentName.replace(/\s+/g, "_").toLowerCase()}`;
  await exportToExcel(data, fileName, "Report Card");
}
