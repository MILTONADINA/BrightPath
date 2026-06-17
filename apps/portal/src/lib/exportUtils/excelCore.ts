import { format } from "date-fns";
import { neutralizeSpreadsheetValue } from "@/lib/spreadsheet-safe";

/**
 * Export data to Excel file (async version using ExcelJS)
 */
export async function exportToExcel<T extends Record<string, unknown>>(
  data: T[],
  fileName: string,
  sheetName: string = "Sheet1"
) {
  if (!data || data.length === 0) {
    throw new Error("No data to export");
  }

  // Create workbook and worksheet
  const { Workbook } = await import("exceljs");
  const workbook = new Workbook();
  const worksheet = workbook.addWorksheet(sheetName);

  // Add headers
  const headers = Object.keys(data[0]);
  worksheet.addRow(headers);

  // Style header row
  const headerRow = worksheet.getRow(1);
  headerRow.font = { bold: true };
  headerRow.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FFE0E0E0" },
  };

  // Add data rows (neutralize formula-injection in string cells)
  data.forEach((row) =>
    worksheet.addRow(Object.values(row).map(neutralizeSpreadsheetValue))
  );

  // Auto-size columns (approximate)
  const maxWidth = 50;
  worksheet.columns.forEach((column, index) => {
    const header = headers[index] || "";
    const maxLength = Math.max(
      header.length,
      ...data.map((row) => String(row[header] || "").length)
    );
    column.width = Math.min(maxLength + 2, maxWidth);
  });

  // Generate file
  const timestamp = format(new Date(), "yyyy-MM-dd_HHmmss");
  const fullFileName = `${fileName}_${timestamp}.xlsx`;

  // Download
  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fullFileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
