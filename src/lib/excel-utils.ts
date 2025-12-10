/**
 * Excel Utilities using ExcelJS
 * Replaces the vulnerable xlsx package with the secure exceljs library
 */

import ExcelJS from "exceljs";

/**
 * Helper function to download a workbook as an Excel file
 */
export async function downloadWorkbook(
  workbook: ExcelJS.Workbook,
  filename: string
) {
  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename.endsWith(".xlsx") ? filename : `${filename}.xlsx`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Create a workbook from JSON data and download it
 */
export async function exportToExcel(
  data: Record<string, unknown>[],
  filename: string,
  sheetName: string = "Sheet1"
) {
  if (!data || data.length === 0) {
    throw new Error("No data to export");
  }

  const workbook = new ExcelJS.Workbook();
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

  // Add data rows
  data.forEach((row) => worksheet.addRow(Object.values(row)));

  // Auto-fit columns (approximate)
  worksheet.columns.forEach((column) => {
    column.width = 15;
  });

  await downloadWorkbook(workbook, filename);
}

/**
 * Create workbook from array of arrays (AOA) and download
 */
export async function exportAOAToExcel(
  data: unknown[][],
  filename: string,
  sheetName: string = "Sheet1"
) {
  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet(sheetName);

  // Add all rows
  data.forEach((row) => worksheet.addRow(row));

  // Style header row if exists
  if (data.length > 0) {
    const headerRow = worksheet.getRow(1);
    headerRow.font = { bold: true };
  }

  await downloadWorkbook(workbook, filename);
}

/**
 * Read an Excel file and return parsed data
 */
export async function readExcelFile(file: File): Promise<{
  sheetNames: string[];
  data: Record<string, unknown>[];
}> {
  const arrayBuffer = await file.arrayBuffer();
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(arrayBuffer);

  const sheetNames = workbook.worksheets.map((ws) => ws.name);
  const firstSheet = workbook.worksheets[0];

  if (!firstSheet) {
    return { sheetNames: [], data: [] };
  }

  const data: Record<string, unknown>[] = [];
  const headers: string[] = [];

  firstSheet.eachRow((row, rowNumber) => {
    if (rowNumber === 1) {
      // First row is headers
      row.eachCell((cell, colNumber) => {
        headers[colNumber - 1] = String(cell.value || `Column${colNumber}`);
      });
    } else {
      // Data rows
      const rowData: Record<string, unknown> = {};
      row.eachCell((cell, colNumber) => {
        const header = headers[colNumber - 1] || `Column${colNumber}`;
        rowData[header] = cell.value;
      });
      // Only add row if it has at least one non-empty value
      if (Object.values(rowData).some((v) => v != null && v !== "")) {
        data.push(rowData);
      }
    }
  });

  return { sheetNames, data };
}

/**
 * Create a new ExcelJS workbook
 */
export function createWorkbook(): ExcelJS.Workbook {
  return new ExcelJS.Workbook();
}

// Re-export ExcelJS for advanced use cases
export { ExcelJS };
