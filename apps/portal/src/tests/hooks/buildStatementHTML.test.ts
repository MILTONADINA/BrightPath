/**
 * Regression tests for buildStatementHTML (R31-03 stored-XSS fix).
 *
 * The account-statement HTML is rendered via `new Blob([html], { type:
 * "text/html" })` + window.open and saved as a downloadable .html file, so any
 * unescaped, DB-sourced free-text value (student name/email/admission number,
 * invoice/payment references, term names, statuses, methods) is a stored-XSS
 * sink. These tests fail if any of those fields is interpolated raw.
 */
import { describe, it, expect } from 'vitest';
import { buildStatementHTML } from '@/hooks/useFinanceExport/buildStatementHTML';

const summary = {
  totalInvoiced: 10000,
  totalPaid: 7000,
  totalOutstanding: 3000,
};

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
    expect(html).not.toContain('<iframe src=javascript:alert(4)>');
    expect(html).toContain('&lt;iframe src=javascript:alert(4)&gt;');
    expect(html).not.toContain('<a href=x>INV</a>');
    expect(html).toContain('&lt;a href=x&gt;INV&lt;/a&gt;');
    expect(html).not.toContain("<img src=y onerror=alert('m')>");
    expect(html).toContain('&lt;img src=y onerror=alert(&#39;m&#39;)&gt;');
    expect(html).not.toContain('<span>done</span>');
    expect(html).toContain('&lt;span&gt;done&lt;/span&gt;');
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
        summary: { totalInvoiced: 15000, totalPaid: 5000, totalOutstanding: 10000 },
      },
    );

    expect(html).toContain('₦ 15,000');
    expect(html).toContain('₦ 5,000');
    expect(html).toContain('₦ 10,000');
    expect(html).not.toContain('KES');
  });

  it('suppresses mixed-currency statement totals while preserving row units', () => {
    const html = buildStatementHTML(
      { id: 'stu-mixed', profiles: { full_name: 'Mixed Ledger' } },
      {
        invoices: [
          { invoice_number: 'INV-NG', total_amount: 10000, paid_amount: 0, currency: 'NGN', status: 'pending' },
          { invoice_number: 'INV-US', total_amount: 200, paid_amount: 100, currency: 'USD', status: 'paid' },
        ],
        payments: [],
        summary: { totalInvoiced: 10200, totalPaid: 100, totalOutstanding: 10100 },
      },
    );

    expect(html.match(/Mixed currencies/g)).toHaveLength(3);
    expect(html).toContain('₦ 10,000');
    expect(html).toContain('$ 200');
    expect(html).not.toContain('₦ 10,200');
  });

  it('does not denominate an unbounded summary from a capped 100-row statement', () => {
    const invoices = Array.from({ length: 100 }, (_, index) => ({
      invoice_number: `INV-${index}`, total_amount: 1000, paid_amount: 0,
      currency: 'NGN', status: 'pending',
    }));
    const html = buildStatementHTML(
      { id: 'stu-capped', profiles: { full_name: 'Capped Ledger' } },
      {
        invoices,
        payments: [],
        summary: { totalInvoiced: 100000, totalPaid: 0, totalOutstanding: 100000 },
      },
    );

    expect(html.match(/Currency unavailable/g)).toHaveLength(3);
    expect(html).toContain('₦ 1,000');
    expect(html).not.toContain('₦ 100,000');
  });
});
