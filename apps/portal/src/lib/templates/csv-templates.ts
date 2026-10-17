/**
 * CSV Template Generators
 * Provides downloadable templates for bulk imports
 */

import type ExcelJS from "exceljs";

export interface TemplateField {
  name: string;
  example: string;
  description?: string;
}

export async function downloadWorkbook(workbook: ExcelJS.Workbook, filename: string) {
  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export { downloadStudentsTemplate } from './csv-template-students';
export { downloadStaffTemplate } from './csv-template-staff';
export { downloadClassesTemplate } from './csv-template-classes';
export { downloadFeesTemplate } from './csv-template-fees';
