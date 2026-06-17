/**
 * Excel Export functionality for Network Analytics
 * Generates workbooks for school comparison and aggregated report data
 */

import { format } from "date-fns";
import { toast } from "sonner";
import { createWorkbook, downloadWorkbook } from "@/lib/excel-utils";
import { neutralizeSpreadsheetRow } from "@/lib/spreadsheet-safe";
import { formatCurrency } from "@/lib/utils";
import { prodConsole } from "@/lib/production-logger";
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
  try {
    if (type === "comparison" && schoolComparison) {
      const comparisonData = schoolComparison.map((school) => ({
        "School Name": school.school_name,
        Students: school.student_count,
        Staff: school.staff_count,
        "Total Revenue": formatCurrency(school.total_revenue),
        "Collection Rate (%)": school.collection_rate.toFixed(1),
        "Attendance Rate (%)": school.attendance_rate.toFixed(1),
        "Average GPA": school.avg_gpa.toFixed(2),
        "Active Plan": school.active_plan || "N/A",
      }));

      const workbook = createWorkbook();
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
          Value: formatCurrency(
            schoolComparison.reduce((sum, s) => sum + s.total_revenue, 0)
          ),
        },
        {
          Metric: "Average Collection Rate",
          Value: `${(
            schoolComparison.reduce((sum, s) => sum + s.collection_rate, 0) /
            schoolComparison.length
          ).toFixed(1)}%`,
        },
        {
          Metric: "Average Attendance Rate",
          Value: `${(
            schoolComparison.reduce((sum, s) => sum + s.attendance_rate, 0) /
            schoolComparison.length
          ).toFixed(1)}%`,
        },
        {
          Metric: "Average GPA",
          Value: (
            schoolComparison.reduce((sum, s) => sum + s.avg_gpa, 0) /
            schoolComparison.length
          ).toFixed(2),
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
      const workbook = createWorkbook();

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
          Value: formatCurrency(aggregatedReport.total_revenue),
        },
        {
          Metric: "Average Collection Rate",
          Value: `${aggregatedReport.avg_collection_rate}%`,
        },
        {
          Metric: "Average Attendance Rate",
          Value: `${aggregatedReport.avg_attendance_rate}%`,
        },
        { Metric: "Average GPA", Value: aggregatedReport.avg_gpa.toFixed(2) },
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
        Revenue: formatCurrency(trend.amount),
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
