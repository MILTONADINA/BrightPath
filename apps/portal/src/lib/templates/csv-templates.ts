/**
 * CSV Template Generators
 * Provides downloadable templates for bulk imports
 */

import type ExcelJS from "exceljs";
import { downloadSpreadsheet } from '@/lib/exports/portal-export';

export interface TemplateField {
  name: string;
  example: string;
  description?: string;
}

export async function downloadWorkbook(workbook: ExcelJS.Workbook, filename: string) {
  const buffer = await workbook.xlsx.writeBuffer();
  downloadSpreadsheet(buffer, filename);
}

export { downloadStudentsTemplate } from './csv-template-students';
export { downloadStaffTemplate } from './csv-template-staff';
export { downloadClassesTemplate } from './csv-template-classes';
export { downloadFeesTemplate } from './csv-template-fees';
