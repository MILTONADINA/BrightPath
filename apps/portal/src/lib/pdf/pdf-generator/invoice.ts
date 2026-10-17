import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { backendApi } from '@/lib/api/backendApi';
import { addHeader, addFooter } from './layout';
import { formatDbDate } from "@/lib/db-calendar-date";
import { compareExactMoney } from '@/lib/exact-money';
import { formatCurrency } from '@/lib/utils';

/**
 * Generate invoice PDF
 */
export async function generateInvoice(invoiceId: string): Promise<Blob> {
  const { data: invoiceData } = await backendApi.get<{
    invoice: {
      invoice_number: string;
      issue_date: string;
      due_date: string;
      currency: string;
      total_amount: string;
      discount_amount: string;
      final_amount: string;
    };
    student: { full_name: string; admission_number: string };
    organization: { name: string };
    items: Array<{ description: string; quantity?: number; unit_price: string; total_amount: string }>;
  }>(`/reports/invoice-data/${invoiceId}`);

  if (!invoiceData) throw new Error('Invoice not found');

  const doc = new jsPDF();

  // Header
  addHeader(doc, invoiceData.organization.name, 'INVOICE');

  // Invoice details
  doc.setFontSize(11);
  doc.text(`Invoice No: ${invoiceData.invoice.invoice_number}`, 140, 60);
  doc.text(`Date: ${formatDbDate(invoiceData.invoice.issue_date, 'dd/MM/yyyy')}`, 140, 70);
  doc.text(`Due Date: ${formatDbDate(invoiceData.invoice.due_date, 'dd/MM/yyyy')}`, 140, 80);

  // Bill to
  doc.setFontSize(12);
  doc.text('Bill To:', 20, 60);
  doc.setFontSize(10);
  doc.text(invoiceData.student.full_name, 20, 70);
  doc.text(`Adm No: ${invoiceData.student.admission_number}`, 20, 77);

  // Line items table
  const items = invoiceData.items.map(item => [
    item.description,
    item.quantity?.toString() || '1',
    formatCurrency(item.unit_price, invoiceData.invoice.currency),
    formatCurrency(item.total_amount, invoiceData.invoice.currency),
  ]);

  autoTable(doc, {
    startY: 95,
    head: [['Description', 'Qty', 'Unit Price', 'Amount']],
    body: items,
    theme: 'striped',
    headStyles: { fillColor: [41, 128, 185] },
  });

  const finalY = (doc as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY;

  // Totals
  doc.setFontSize(11);
  doc.text(`Subtotal:`, 140, finalY + 15);
  doc.text(formatCurrency(invoiceData.invoice.total_amount, invoiceData.invoice.currency), 170, finalY + 15);

  if (compareExactMoney(invoiceData.invoice.discount_amount, '0.00') === 1) {
    doc.text(`Discount:`, 140, finalY + 25);
    doc.text(formatCurrency(invoiceData.invoice.discount_amount, invoiceData.invoice.currency), 170, finalY + 25);
  }

  doc.setFont(undefined as unknown as string, 'bold');
  doc.text(`Total:`, 140, finalY + 35);
  doc.text(formatCurrency(invoiceData.invoice.final_amount, invoiceData.invoice.currency), 170, finalY + 35);

  // Payment instructions
  doc.setFont(undefined as unknown as string, 'normal');
  doc.setFontSize(9);
  doc.text('Payment Methods: M-Pesa, Bank Transfer, Cash', 20, finalY + 55);
  doc.text(`M-Pesa Paybill: [School Paybill Number]`, 20, finalY + 62);

  addFooter(doc);

  return doc.output('blob');
}
