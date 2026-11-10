/**
 * Regression tests for buildStatementHTML (R31-03 stored-XSS fix).
 *
 * The account-statement HTML is rendered via `new Blob([html], { type:
 * "text/html" })` + window.open and saved as a downloadable .html file, so any
 * unescaped, DB-sourced free-text value (student name/email/admission number,
 * invoice/payment references, term names, statuses, methods) is a stored-XSS
 * sink. These tests fail if any of those fields is interpolated raw.
 */
import { afterEach, describe, it, expect } from 'vitest';
import { buildStatementHTML } from '@/hooks/useFinanceExport/buildStatementHTML';

const originalTimezone = process.env.TZ;

afterEach(() => {
  if (originalTimezone === undefined) delete process.env.TZ;
  else process.env.TZ = originalTimezone;
});

const summary = singleCurrencySummary('10000.00', '7000.00', '3000.00');

// FR-033: scalar totals only for one currency; per-currency rows always present.
function singleCurrencySummary(
  invoiced: string,
  paid: string,
  outstanding: string,
  currency = 'KES',
) {
  return {
    totalInvoiced: invoiced,
    totalPaid: paid,
    totalOutstanding: outstanding,
    byCurrency: [
      { currency, totalInvoiced: invoiced, totalPaid: paid, totalOutstanding: outstanding },
    ],
  };
}

function paymentTableBody(html: string): string {
  const paymentSection = html.split('<h3>Payment History</h3>')[1] ?? '';
  return paymentSection.match(/<tbody>([\s\S]*?)<\/tbody>/)?.[1] ?? '';
}

describe('buildStatementHTML — XSS escaping', () => {
  const student = {
    id: 'stu-xss',
    admission_number: '"><svg/onload=alert(1)>',
    profiles: {
      full_name: '<img src=x onerror=alert(document.cookie)>',
      email: '<script>alert(2)</script>@evil.test',
    },
  };

  const statementData = {
    invoices: [
      {
        invoice_number: '<b>INV-<script>alert(3)</script></b>',
        terms: { name: '<i>Term & "1"</i>' },
        status: '<u>paid</u>',
        currency: 'KES',
        total_amount: 10000,
        paid_amount: 7000,
        due_date: '2025-02-01',
      },
    ],
    payments: [
      {
        payment_reference: '<iframe src=javascript:alert(4)>',
        invoices: { invoice_number: '<a href=x>INV</a>' },
        method: "<img src=y onerror=alert('m')>",
        status: '<span>done</span>',
        currency: 'KES',
        amount: 7000,
        paid_at: '2025-01-15',
      },
    ],
    summary,
  };

  it('escapes the student full name (no raw <img onerror>)', () => {
    const html = buildStatementHTML(student, statementData);
    expect(html).not.toContain('<img src=x onerror=alert(document.cookie)>');
    expect(html).toContain('&lt;img src=x onerror=alert(document.cookie)&gt;');
  });

  it('escapes the student email (no raw <script>)', () => {
    const html = buildStatementHTML(student, statementData);
    expect(html).not.toContain('<script>alert(2)</script>@evil.test');
    expect(html).toContain('&lt;script&gt;alert(2)&lt;/script&gt;');
  });

  it('escapes the admission number including quotes', () => {
    const html = buildStatementHTML(student, statementData);
    expect(html).not.toContain('"><svg/onload=alert(1)>');
    expect(html).toContain('&quot;&gt;&lt;svg/onload=alert(1)&gt;');
  });

  it('escapes invoice number, term name (incl. & and quotes) and status', () => {
    const html = buildStatementHTML(student, statementData);
    expect(html).not.toContain('<script>alert(3)</script>');
    expect(html).toContain('&lt;b&gt;INV-&lt;script&gt;alert(3)&lt;/script&gt;');
    // Ampersand and quotes in term name are escaped.
    expect(html).toContain('&lt;i&gt;Term &amp; &quot;1&quot;&lt;/i&gt;');
    expect(html).not.toContain('<u>paid</u>');
    expect(html).toContain('&lt;u&gt;paid&lt;/u&gt;');
  });

  it('escapes payment reference, related invoice number, method and status', () => {
    const html = buildStatementHTML(student, statementData);
    const paymentRows = paymentTableBody(html);
    expect(paymentRows.match(/<tr>/g)).toHaveLength(1);
    expect(paymentRows).not.toContain('<iframe src=javascript:alert(4)>');
    expect(paymentRows).toContain('&lt;iframe src=javascript:alert(4)&gt;');
    expect(paymentRows).not.toContain('<a href=x>INV</a>');
    expect(paymentRows).toContain('&lt;a href=x&gt;INV&lt;/a&gt;');
    expect(paymentRows).not.toContain("<img src=y onerror=alert('m')>");
    expect(paymentRows).toContain('&lt;img src=y onerror=alert(&#39;m&#39;)&gt;');
    expect(paymentRows).not.toContain('<span>done</span>');
    expect(paymentRows).toContain('&lt;span&gt;done&lt;/span&gt;');
    expect(paymentRows).toContain(new Date('2025-01-15').toLocaleDateString());
  });

  it('maps canonical flat payment fields to invoice, method, and date cells', () => {
    process.env.TZ = 'Atlantic/Cape_Verde';
    const html = buildStatementHTML(
      { id: 'stu-canonical', admission_number: 'CAN-1', profiles: { full_name: 'Canonical Student' } },
      {
        invoices: [{
          id: 'invoice-canonical', invoice_number: 'INV-CANONICAL', total_amount: 9000,
          paid_amount: 4000, currency: 'KES', status: 'partial',
        }],
        payments: [{
          id: 'payment-canonical', invoice_id: 'invoice-canonical',
          payment_reference: 'PAY-CANONICAL', amount: 4000, currency: 'KES',
          payment_method: 'mpesa', payment_date: '2026-08-11', status: 'completed',
        }],
        summary: singleCurrencySummary('9000.00', '4000.00', '5000.00'),
      },
    );
    const paymentRows = paymentTableBody(html);

    expect(paymentRows.match(/<tr>/g)).toHaveLength(1);
    expect(paymentRows).toContain('<td>PAY-CANONICAL</td>');
    expect(paymentRows).toContain('<td>INV-CANONICAL</td>');
    expect(paymentRows).toContain('<td>mpesa</td>');
    // INV-TIME-001: payments.payment_date is @db.Date. In UTC-1 the former
    // instant conversion expected Aug 10 and blessed the production defect.
    expect(paymentRows).toContain('<td>08/11/2026</td>');
    expect(paymentRows).not.toContain('N/A');
  });

  it('does not escape numeric/formatted summary values', () => {
    const html = buildStatementHTML(student, statementData);
    expect(html).toContain('KSh 10,000');
    expect(html).toContain('KSh 7,000');
    expect(html).toContain('KSh 3,000');
  });

  it('falls back to safe placeholders when fields are missing', () => {
    const html = buildStatementHTML(
      { id: 'stu-empty', profiles: null, admission_number: null },
      { invoices: [], payments: [], summary }
    );
    expect(html).toContain('<h2>Student</h2>');
    expect(html).toContain('<strong>Admission Number:</strong> N/A');
  });

  it('uses stored NGN denominations for rows and the single-currency summary', () => {
    const html = buildStatementHTML(
      { id: 'stu-ng', admission_number: 'NG-1', profiles: { full_name: 'Ada' } },
      {
        invoices: [{
          invoice_number: 'INV-NG', total_amount: 15000, paid_amount: 5000,
          currency: 'NGN', status: 'partial',
        }],
        payments: [{
          payment_reference: 'PAY-NG', amount: 5000, currency: 'NGN',
          method: 'bank_transfer', status: 'completed',
        }],
        summary: singleCurrencySummary('15000.00', '5000.00', '10000.00', 'NGN'),
      },
    );

    expect(html).toContain('₦ 15,000');
    expect(html).toContain('₦ 5,000');
    expect(html).toContain('₦ 10,000');
    expect(html).not.toContain('KES');
  });

  it('never sums mixed-currency totals and keeps each row in its own unit', () => {
    const html = buildStatementHTML(
      { id: 'stu-mixed', profiles: { full_name: 'Mixed Ledger' } },
      {
        invoices: [
          { invoice_number: 'INV-NG', total_amount: 10000, paid_amount: 0, currency: 'NGN', status: 'pending' },
          { invoice_number: 'INV-US', total_amount: 200, paid_amount: 100, currency: 'USD', status: 'paid' },
        ],
        payments: [],
        summary: {
          totalInvoiced: null,
          totalPaid: null,
          totalOutstanding: null,
          byCurrency: [
            { currency: 'NGN', totalInvoiced: '10000.00', totalPaid: '0.00', totalOutstanding: '10000.00' },
            { currency: 'USD', totalInvoiced: '200.00', totalPaid: '100.00', totalOutstanding: '100.00' },
          ],
        },
      },
    );

    expect(html).not.toContain('Mixed currencies');
    expect(html).toContain('₦ 10,000');
    expect(html).toContain('$ 200');
    expect(html).not.toContain('₦ 10,200');
  });

  it('denominates a complete 100-row ledger when its lines match the summary', () => {
    const invoices = Array.from({ length: 100 }, (_, index) => ({
      invoice_number: `INV-${index}`, total_amount: 1000, paid_amount: 0,
      currency: 'NGN', status: 'pending',
    }));
    const html = buildStatementHTML(
      { id: 'stu-complete', profiles: { full_name: 'Complete Ledger' } },
      {
        invoices,
        payments: [],
        summary: singleCurrencySummary('100000.00', '0.00', '100000.00', 'NGN'),
      },
    );

    expect(html).not.toContain('Currency unavailable');
    expect(html).toContain('₦ 1,000');
    expect(html).toContain('₦ 100,000');
  });
});
