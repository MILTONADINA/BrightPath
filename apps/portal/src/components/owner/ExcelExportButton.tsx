/**
 * Excel Export functionality for Network Analytics
 * Generates workbooks for school comparison and aggregated report data
 */

import { format } from "date-fns";
import { toast } from "sonner";
import { createWorkbook, downloadWorkbook } from "@/lib/excel-utils";
import { neutralizeSpreadsheetRow } from "@/lib/spreadsheet-safe";
import { formatCurrency } from "@/lib/utils";
import {
  measuredAverage,
  measuredCell,
  measuredMoneyCell,
  measuredMoneyTotal,
} from "./export-measured";
import { prodConsole } from "@/lib/production-logger";
import { cohortExportsBuildEnabled } from "@/lib/cohort-exports/flag";
import { routeClientExportToServerJob } from "@/lib/cohort-exports/client-export-gate";
import type { SchoolComparisonData, AggregatedReportData } from "@/hooks/useNetworkAnalyticsPage";

interface ExcelExportProps {
  type: "comparison" | "report";
  schoolComparison?: SchoolComparisonData[];
  aggregatedReport?: AggregatedReportData;
}

export async function exportNetworkData({
  type,
  schoolComparison,
  aggregatedReport,
}: ExcelExportProps) {
  // FR-008: loaded network rows are never built into a browser file when the
  // cohort-export flag is ON (no server purpose exists, so it is refused).
  if (
    cohortExportsBuildEnabled() &&
    (await routeClientExportToServerJob({ label: "Network report", server: null }))
  ) {
    return;
  }
  try {
    if (type === "comparison" && schoolComparison) {
      // A metric the analytics API never computed must reach the spreadsheet as
      // "Not measured" — writing 0 / 0.0 there reports a fabricated figure as
      // this network's revenue, collection, attendance and GPA (INV-TRUTH-002).
      const comparisonData = schoolComparison.map((school) => ({
        "School Name": school.school_name,
        Students: school.student_count,
        Staff: school.staff_count,
        "Total Revenue": measuredMoneyCell(school.total_revenue, school.currency),
        "Collection Rate (%)": measuredCell(school.collection_rate, 1),
        "Attendance Rate (%)": measuredCell(school.attendance_rate, 1),
        "Average GPA": measuredCell(school.avg_gpa, 2),
        "Active Plan": school.active_plan || "N/A",
      }));

      const workbook = await createWorkbook();
      const worksheet = workbook.addWorksheet("School Comparison");
      if (comparisonData.length > 0) {
        worksheet.columns = Object.keys(comparisonData[0]).map((key) => ({
          header: key,
          key,
        }));
        comparisonData.forEach((row) =>
          worksheet.addRow(neutralizeSpreadsheetRow(row))
        );
      }

      const summaryData = [
        { Metric: "Total Schools", Value: String(schoolComparison.length) },
        {
          Metric: "Total Students",
          Value: String(
            schoolComparison.reduce((sum, s) => sum + s.student_count, 0)
          ),
        },
        {
          Metric: "Total Staff",
          Value: String(
            schoolComparison.reduce((sum, s) => sum + s.staff_count, 0)
          ),
        },
        {
          Metric: "Total Revenue",
          Value: measuredMoneyTotal(
            schoolComparison.map((s) => ({
              amount: s.total_revenue,
              currency: s.currency,
            }))
          ),
        },
        {
          Metric: "Average Collection Rate",
          Value: measuredAverage(
            schoolComparison.map((s) => s.collection_rate),
            1,
            "%"
          ),
        },
        {
          Metric: "Average Attendance Rate",
          Value: measuredAverage(
            schoolComparison.map((s) => s.attendance_rate),
            1,
            "%"
          ),
        },
        {
          Metric: "Average GPA",
          Value: measuredAverage(
            schoolComparison.map((s) => s.avg_gpa),
            2
          ),
        },
      ];
      const summarySheet = workbook.addWorksheet("Summary");
      summarySheet.columns = [
        { header: "Metric", key: "Metric" },
        { header: "Value", key: "Value" },
      ];
      summaryData.forEach((row) =>
        summarySheet.addRow(neutralizeSpreadsheetRow(row))
      );

      const timestamp = format(new Date(), "yyyy-MM-dd_HHmmss");
      await downloadWorkbook(workbook, `network_comparison_${timestamp}`);
      toast.success("School comparison exported successfully");
    } else if (type === "report" && aggregatedReport) {
      const workbook = await createWorkbook();

      const summaryData = [
        {
          Metric: "Total Schools",
          Value: String(aggregatedReport.total_schools),
        },
        {
          Metric: "Total Students",
          Value: String(aggregatedReport.total_students),
        },
        {
          Metric: "Total Staff",
          Value: String(aggregatedReport.total_staff),
        },
        {
          Metric: "Total Revenue",
          Value: formatCurrency(
            aggregatedReport.total_revenue,
            aggregatedReport.currency ?? undefined
          ),
        },
        {
          Metric: "Average Collection Rate",
          Value: `${aggregatedReport.avg_collection_rate}%`,
        },
        {
          Metric: "Average Attendance Rate",
          Value: measuredAverage([aggregatedReport.avg_attendance_rate], 1, "%"),
        },
        {
          Metric: "Average GPA",
          Value: measuredCell(aggregatedReport.avg_gpa, 2),
        },
      ];
      const summarySheet = workbook.addWorksheet("Summary");
      summarySheet.columns = [
        { header: "Metric", key: "Metric" },
        { header: "Value", key: "Value" },
      ];
      summaryData.forEach((row) =>
        summarySheet.addRow(neutralizeSpreadsheetRow(row))
      );

      const enrollmentData = aggregatedReport.enrollment_trend.map(
        (trend) => ({
          Month: trend.month,
          "New Enrollments": String(trend.count),
        })
      );
      const enrollmentSheet = workbook.addWorksheet("Enrollment Trend");
      enrollmentSheet.columns = [
        { header: "Month", key: "Month" },
        { header: "New Enrollments", key: "New Enrollments" },
      ];
      enrollmentData.forEach((row) =>
        enrollmentSheet.addRow(neutralizeSpreadsheetRow(row))
      );

      const revenueData = aggregatedReport.revenue_trend.map((trend) => ({
        Month: trend.month,
        Revenue: formatCurrency(trend.amount, aggregatedReport.currency ?? undefined),
      }));
      const revenueSheet = workbook.addWorksheet("Revenue Trend");
      revenueSheet.columns = [
        { header: "Month", key: "Month" },
        { header: "Revenue", key: "Revenue" },
      ];
      revenueData.forEach((row) =>
        revenueSheet.addRow(neutralizeSpreadsheetRow(row))
      );

      const timestamp = format(new Date(), "yyyy-MM-dd_HHmmss");
      await downloadWorkbook(workbook, `network_report_${timestamp}`);
      toast.success("Aggregated report exported successfully");
    } else {
      toast.error("No data available to export");
    }
  } catch (error) {
    prodConsole.error("Export error:", error);
    toast.error("Failed to export data. Please try again.");
  }
}
