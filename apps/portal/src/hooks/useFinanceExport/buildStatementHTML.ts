import { escapeHtml } from "@/lib/html/escapeHtml";

import type {
  InvoiceWithStudentRelations,
  PaymentWithInvoiceRelations,
} from "@/types/database";

export interface StatementStudent {
  id: string;
  admission_number?: string | null;
  profiles?: { full_name?: string | null; email?: string | null } | null;
}

export interface StatementData {
  invoices: unknown[];
  payments: unknown[];
  summary: {
    totalInvoiced: number;
    totalPaid: number;
    totalOutstanding: number;
  };
}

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
  const studentName = escapeHtml(student.profiles?.full_name || "Student");
  const admissionNumber = escapeHtml(student.admission_number || "N/A");
  const email = escapeHtml(student.profiles?.email || "N/A");

  const invoiceRows = (statementData.invoices as InvoiceWithStudentRelations[])
    .map((invoice) => {
      const outstanding =
        (invoice.total_amount || 0) - (invoice.paid_amount || 0);
      return `
                    <tr>
                      <td>${escapeHtml(invoice.invoice_number || "N/A")}</td>
                      <td>${escapeHtml(invoice.terms?.name || "N/A")}</td>
                      <td class="amount">KES ${(
                        invoice.total_amount || 0
                      ).toLocaleString()}</td>
                      <td class="amount">KES ${(
                        invoice.paid_amount || 0
                      ).toLocaleString()}</td>
                      <td class="amount">KES ${outstanding.toLocaleString()}</td>
                      <td>${escapeHtml(invoice.status || "N/A")}</td>
                      <td>${
                        invoice.due_date
                          ? new Date(invoice.due_date).toLocaleDateString()
                          : "N/A"
                      }</td>
                    </tr>
                  `;
    })
    .join("");

  const paymentRows = (statementData.payments as PaymentWithInvoiceRelations[])
    .map((payment) => {
      return `
                    <tr>
                      <td>${escapeHtml(payment.payment_reference || "N/A")}</td>
                      <td>${escapeHtml(
                        payment.invoices?.invoice_number || "N/A"
                      )}</td>
                      <td class="amount">KES ${(
                        payment.amount || 0
                      ).toLocaleString()}</td>
                      <td>${escapeHtml(payment.method || "N/A")}</td>
                      <td>${escapeHtml(payment.status || "N/A")}</td>
                      <td>${
                        payment.paid_at
                          ? new Date(payment.paid_at).toLocaleDateString()
                          : "N/A"
                      }</td>
                    </tr>
                  `;
    })
    .join("");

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
              <div class="summary-row">
                <span>Total Invoiced:</span>
                <strong>KES ${statementData.summary.totalInvoiced.toLocaleString()}</strong>
              </div>
              <div class="summary-row">
                <span>Total Paid:</span>
                <strong>KES ${statementData.summary.totalPaid.toLocaleString()}</strong>
              </div>
              <div class="summary-row">
                <span>Outstanding Balance:</span>
                <strong>KES ${statementData.summary.totalOutstanding.toLocaleString()}</strong>
              </div>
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
