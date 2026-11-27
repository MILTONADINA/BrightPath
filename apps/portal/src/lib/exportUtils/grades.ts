import { format } from "date-fns";
import { exportToExcel } from "./excelCore";
import { neutralizeSpreadsheetValue } from "@/lib/spreadsheet-safe";
import { formatDbDate } from "@/lib/db-calendar-date";
import { cohortExportsBuildEnabled } from "@/lib/cohort-exports/flag";
import {
  officialReportExportSource,
  routeClientExportToServerJob,
} from "@/lib/cohort-exports/client-export-gate";
import type { Assessment, GradeStatistics } from "@/lib/api/grades";
import {
  mapAssessmentGradeExportRows,
  mapGradeExportRows,
  mapStudentGradeExportRows,
} from "./grade-export-adapter";

/**
 * Export grades to Excel
 */
export async function exportGrades(grades: unknown[], assessmentName?: string) {
  const data = mapGradeExportRows(grades);

  const fileName = assessmentName
    ? `grades_${assessmentName.replace(/\s+/g, "_").toLowerCase()}`
    : "grades";
  return exportToExcel(data, fileName, "Grades");
}

/**
 * Export assessment grades with statistics
 */
export async function exportAssessmentGrades(
  grades: unknown[],
  assessment: Assessment,
  stats?: GradeStatistics
): Promise<boolean> {
  // FR-008: this workbook bypasses excelCore, so it carries its own gate.
  if (
    cohortExportsBuildEnabled() &&
    (await routeClientExportToServerJob(officialReportExportSource("Assessment grades")))
  ) {
    return false;
  }
  const { Workbook } = await import("exceljs");
  const workbook = new Workbook();

  // Add grades sheet
  const gradesSheet = workbook.addWorksheet("Grades");
  const gradesData = mapAssessmentGradeExportRows(grades, assessment);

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
      ["Course", assessment.subjects?.name || assessment.courses?.name || "N/A"],
      ["Class", assessment.classes?.name || "N/A"],
      ["Term", assessment.terms?.name || "N/A"],
      ["Type", assessment.type],
      ["Total Marks", assessment.max_marks],
      [
        "Date",
        assessment.date
          ? formatDbDate(assessment.date, "yyyy-MM-dd")
          : "N/A",
      ],
      ["", ""],
      ["Total Students", stats.count],
      ["Average Score", stats.average.toFixed(2)],
      ["Highest Score", stats.highest ?? "N/A"],
      ["Lowest Score", stats.lowest ?? "N/A"],
      ["Pass Rate", `${stats.passRate.toFixed(1)}%`],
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
  return true;
}

/**
 * Export student report card to Excel
 */
export async function exportStudentReport(
  studentName: string,
  grades: unknown[],
  _stats?: Record<string, unknown>
) {
  const data = mapStudentGradeExportRows(grades);

  const fileName = `report_${studentName.replace(/\s+/g, "_").toLowerCase()}`;
  return exportToExcel(data, fileName, "Report Card");
}
