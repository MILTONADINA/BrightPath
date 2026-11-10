import { escapeHtml } from '@/lib/html/escapeHtml';
import {
  formatStoredFeeBalance,
  formatStoredFeeMoney,
} from '@/lib/fee-currency';
import { statementCurrencyLines, type StatementCurrencyRow } from './statement-currency';
import { formatDbDate } from '@/lib/db-calendar-date';

import type { InvoiceWithStudentRelations, PaymentWithInvoiceRelations } from '@/types/database';

export interface StatementStudent {
  id: string;
  admission_number?: string | null;
  profiles?: { full_name?: string | null; email?: string | null } | null;
}

export interface StatementData {
  invoices: unknown[];
  payments: unknown[];
  summary: {
    // Scalars are present only for exactly one currency (FR-033); see byCurrency.
    totalInvoiced: string | null;
    totalPaid: string | null;
    totalOutstanding: string | null;
    byCurrency: StatementCurrencyRow[];
  };
}

type StatementInvoice = InvoiceWithStudentRelations & { currency?: string | null };
type StatementPayment = PaymentWithInvoiceRelations & {
  currency?: string | null;
  invoice_id?: string | null;
  payment_method?: string | null;
  payment_date?: string | null;
};

/**
 * Build the account-statement HTML document.
 *
 * Every DB-sourced free-text value (names, email, admission/invoice/payment
 * references, term names, statuses, methods) is passed through escapeHtml so a
 * crafted value such as `<img src=x onerror=...>` cannot execute when the
 * result is rendered as a `text/html` Blob via window.open or saved as an .html
 * file. Numbers and dates are produced by our own formatting and are inherently
 * safe, so they are not escaped.
 */
export function buildStatementHTML(
  student: StatementStudent,
  statementData: StatementData
): string {
  const studentName = escapeHtml(student.profiles?.full_name || 'Student');
  const admissionNumber = escapeHtml(student.admission_number || 'N/A');
  const email = escapeHtml(student.profiles?.email || 'N/A');
  const invoices = statementData.invoices as StatementInvoice[];
  const payments = statementData.payments as StatementPayment[];
  const invoiceNumbersById = new Map(
    invoices.map((invoice) => [invoice.id, invoice.invoice_number] as const)
  );
  // Per currency, each in its own unit: the document never sums or converts
  // denominations (FR-033) and matches the on-screen StatementDialog.
  const currencyLines = statementCurrencyLines(statementData.summary.byCurrency);

  const invoiceRows = invoices
    .map((invoice) => {
      return `
                    <tr>
                      <td>${escapeHtml(invoice.invoice_number || 'N/A')}</td>
                      <td>${escapeHtml(invoice.terms?.name || 'N/A')}</td>
                      <td class="amount">${formatStoredFeeMoney(invoice.total_amount, invoice.currency)}</td>
                      <td class="amount">${formatStoredFeeMoney(invoice.paid_amount ?? 0, invoice.currency)}</td>
                      <td class="amount">${formatStoredFeeBalance(invoice.total_amount, invoice.paid_amount, invoice.currency)}</td>
                      <td>${escapeHtml(invoice.status || 'N/A')}</td>
                      <td>${invoice.due_date ? formatDbDate(invoice.due_date, 'PP') : 'N/A'}</td>
                    </tr>
                  `;
    })
    .join('');

  const paymentRows = payments
    .map((payment) => {
      const invoiceNumber =
        payment.invoices?.invoice_number ??
        (payment.invoice_id ? invoiceNumbersById.get(payment.invoice_id) : undefined);
      const paymentMethod = payment.payment_method ?? payment.method;
      return `
                    <tr>
                      <td>${escapeHtml(payment.payment_reference || 'N/A')}</td>
                      <td>${escapeHtml(invoiceNumber || 'N/A')}</td>
                      <td class="amount">${formatStoredFeeMoney(payment.amount, payment.currency)}</td>
                      <td>${escapeHtml(paymentMethod || 'N/A')}</td>
                      <td>${escapeHtml(payment.status || 'N/A')}</td>
                      <td>${
                        payment.payment_date
                          ? formatDbDate(payment.payment_date, 'P')
                          : payment.paid_at
                            ? new Date(payment.paid_at).toLocaleDateString()
                            : 'N/A'
                      }</td>
                    </tr>
                  `;
    })
    .join('');

  return `
        <!DOCTYPE html>
        <html>
          <head>
            <meta charset="utf-8">
            <title>Account Statement - ${studentName}</title>
            <style>
              body { font-family: Arial, sans-serif; margin: 40px; line-height: 1.6; }
              .header { text-align: center; margin-bottom: 30px; border-bottom: 2px solid #333; padding-bottom: 20px; }
              .student-info { margin-bottom: 30px; }
              .summary { background-color: #f9f9f9; padding: 20px; margin: 20px 0; border-radius: 5px; }
              .summary-row { display: flex; justify-content: space-between; margin: 10px 0; }
              table { width: 100%; border-collapse: collapse; margin: 20px 0; }
              th, td { border: 1px solid #ddd; padding: 12px; text-align: left; }
              th { background-color: #f2f2f2; font-weight: bold; }
              .amount { text-align: right; }
              .footer { margin-top: 40px; text-align: center; color: #666; font-size: 12px; }
            </style>
          </head>
          <body>
            <div class="header">
              <h1>Account Statement</h1>
              <p>${new Date().toLocaleDateString()}</p>
            </div>

            <div class="student-info">
              <h2>${studentName}</h2>
              <p><strong>Admission Number:</strong> ${admissionNumber}</p>
              <p><strong>Email:</strong> ${email}</p>
            </div>

            <div class="summary">
              <h3>Account Summary</h3>
              ${
                currencyLines.length === 0
                  ? '<p>No owing invoices.</p>'
                  : currencyLines
                      .map(
                        (line) => `
              <h4>${escapeHtml(line.currency)}</h4>
              <div class="summary-row">
                <span>Total Invoiced:</span>
                <strong>${line.invoiced}</strong>
              </div>
              <div class="summary-row">
                <span>Total Paid:</span>
                <strong>${line.paid}</strong>
              </div>
              <div class="summary-row">
                <span>Outstanding Balance:</span>
                <strong>${line.outstanding}</strong>
              </div>`
                      )
                      .join('')
              }
            </div>

            <h3>Invoices</h3>
            <table>
              <thead>
                <tr>
                  <th>Invoice #</th>
                  <th>Term</th>
                  <th>Total Amount</th>
                  <th>Paid Amount</th>
                  <th>Outstanding</th>
                  <th>Status</th>
                  <th>Due Date</th>
                </tr>
              </thead>
              <tbody>${invoiceRows}</tbody>
            </table>

            <h3>Payment History</h3>
            <table>
              <thead>
                <tr>
                  <th>Payment Reference</th>
                  <th>Invoice #</th>
                  <th>Amount</th>
                  <th>Method</th>
                  <th>Status</th>
                  <th>Date</th>
                </tr>
              </thead>
              <tbody>${paymentRows}</tbody>
            </table>

            <div class="footer">
              <p>Generated on ${new Date().toLocaleString()}</p>
              <p>This is a computer-generated statement. Please contact the school for any discrepancies.</p>
            </div>
          </body>
        </html>
      `;
}
