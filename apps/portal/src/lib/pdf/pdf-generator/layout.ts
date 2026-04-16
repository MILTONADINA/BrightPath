import type { jsPDF } from 'jspdf';
import { format } from 'date-fns';

/**
 * Add header to PDF
 */
export function addHeader(doc: jsPDF, schoolName: string, title: string): void {
  doc.setFontSize(18);
  doc.setFont(undefined as unknown as string, 'bold');
  doc.text(schoolName, doc.internal.pageSize.width / 2, 20, { align: 'center' });

  doc.setFontSize(14);
  doc.text(title, doc.internal.pageSize.width / 2, 30, { align: 'center' });

  doc.setFont(undefined as unknown as string, 'normal');
  doc.setLineWidth(0.5);
  doc.line(20, 35, doc.internal.pageSize.width - 20, 35);
}

/**
 * Add footer to PDF
 */
export function addFooter(doc: jsPDF): void {
  const pageCount = doc.getNumberOfPages();

  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.text(
      `Page ${i} of ${pageCount}`,
      doc.internal.pageSize.width / 2,
      doc.internal.pageSize.height - 10,
      { align: 'center' }
    );

    doc.text(
      `Generated on ${format(new Date(), 'dd/MM/yyyy HH:mm')}`,
      20,
      doc.internal.pageSize.height - 10
    );
  }
}
