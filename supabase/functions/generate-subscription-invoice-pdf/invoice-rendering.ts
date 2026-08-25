import {
  calendarDayInTimeZone,
  formatCalendarDay,
  shiftCalendarDay,
} from "../_shared/tenant-calendar.ts";
import {
  formatInvoiceMoney,
  formatInvoiceTotal,
  type MoneyValue,
  normalizeCurrencyCode,
  toInvoiceAmount,
} from "./invoice-amounts.ts";

export interface SubscriptionInvoice {
  id: string;
  invoice_number?: string;
  amount?: MoneyValue;
  tax_amount?: MoneyValue;
  total_amount?: MoneyValue;
  currency?: string | null;
  status?: string;
  due_date?: string;
  created_at: string;
  billing_period_start?: string;
  billing_period_end?: string;
  line_items?: unknown;
  tenant?: {
    name?: string;
    timezone?: string;
    settings?: Record<string, unknown>;
  } | null;
}

interface InvoiceLineItem {
  description: string;
  amount: MoneyValue;
  currency?: unknown;
}

export class InvalidInvoiceBreakdownError extends Error {}

export function escapeInvoiceHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function exactMinorUnits(value: MoneyValue): bigint | null {
  if (value === null || value === undefined || value === "") return null;
  const text = String(value).trim();
  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(text);
  if (!match) return null;
  return BigInt(match[1]) * 100n + BigInt((match[2] ?? "").padEnd(2, "0"));
}

function requiredMoney(value: MoneyValue, field: string): bigint {
  const minor = exactMinorUnits(value);
  if (minor === null) {
    throw new InvalidInvoiceBreakdownError(`${field} is not exact money`);
  }
  return minor;
}

function requireDate(value: unknown, field: string): string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new InvalidInvoiceBreakdownError(`${field} is not a calendar date`);
  }
  try {
    shiftCalendarDay(value, 0);
  } catch {
    throw new InvalidInvoiceBreakdownError(`${field} is not a calendar date`);
  }
  return value;
}

function invoiceCurrency(value: unknown): string {
  if (value === null || value === undefined || value === "") return "USD";
  if (typeof value !== "string" || !/^[A-Za-z]{3}$/.test(value.trim())) {
    throw new InvalidInvoiceBreakdownError("invoice currency is invalid");
  }
  return normalizeCurrencyCode(value);
}

function invoiceLines(invoice: SubscriptionInvoice, currency: string) {
  if (!Array.isArray(invoice.line_items) || invoice.line_items.length === 0) {
    throw new InvalidInvoiceBreakdownError("invoice line items are missing");
  }

  return invoice.line_items.map((raw, index) => {
    if (typeof raw !== "object" || raw === null) {
      throw new InvalidInvoiceBreakdownError(
        `line item ${index + 1} is invalid`,
      );
    }
    const item = raw as Partial<InvoiceLineItem>;
    const description = typeof item.description === "string"
      ? item.description.trim()
      : "";
    if (!description) {
      throw new InvalidInvoiceBreakdownError(
        `line item ${index + 1} has no description`,
      );
    }
    if (item.currency !== undefined && item.currency !== null) {
      if (invoiceCurrency(item.currency) !== currency) {
        throw new InvalidInvoiceBreakdownError(
          `line item ${index + 1} currency differs from invoice`,
        );
      }
    }
    return {
      description,
      amount: item.amount,
      minor: requiredMoney(item.amount, `line item ${index + 1} amount`),
    };
  });
}

/** Validate the persisted financial breakdown before it becomes a document. */
export function prepareInvoiceBreakdown(invoice: SubscriptionInvoice) {
  const currency = invoiceCurrency(invoice.currency);
  const subtotal = requiredMoney(invoice.amount, "invoice amount");
  const tax = requiredMoney(invoice.tax_amount ?? 0, "invoice tax amount");
  const total = requiredMoney(invoice.total_amount, "invoice total amount");
  if (subtotal + tax !== total) {
    throw new InvalidInvoiceBreakdownError(
      "invoice subtotal plus tax does not equal total",
    );
  }

  const start = requireDate(
    invoice.billing_period_start,
    "billing period start",
  );
  const end = requireDate(invoice.billing_period_end, "billing period end");
  if (start > end) {
    throw new InvalidInvoiceBreakdownError("billing period is reversed");
  }

  const lines = invoiceLines(invoice, currency);
  const lineTotal = lines.reduce((sum, line) => sum + line.minor, 0n);
  if (lineTotal !== subtotal && lineTotal !== total) {
    throw new InvalidInvoiceBreakdownError(
      "line item amounts do not match the invoice",
    );
  }

  return { currency, subtotal, tax, total, start, end, lines };
}

export function generateInvoiceHtml(invoice: SubscriptionInvoice): string {
  const breakdown = prepareInvoiceBreakdown(invoice);
  const rows = breakdown.lines.map((line) => `
      <tr>
        <td>${escapeInvoiceHtml(line.description)}</td>
        <td>${escapeInvoiceHtml(formatCalendarDay(breakdown.start))} — ${
    escapeInvoiceHtml(formatCalendarDay(breakdown.end))
  }</td>
        <td style="text-align: right;">${
    formatInvoiceMoney(line.amount, breakdown.currency)
  }</td>
      </tr>`).join("");
  const createdAt = new Date(invoice.created_at);
  const timezone = invoice.tenant?.timezone;
  if (
    Number.isNaN(createdAt.getTime()) ||
    typeof timezone !== "string" ||
    timezone.trim() === ""
  ) {
    throw new InvalidInvoiceBreakdownError(
      "invoice creation calendar context is invalid",
    );
  }
  let createdDay: string;
  try {
    createdDay = calendarDayInTimeZone(createdAt, timezone);
  } catch {
    throw new InvalidInvoiceBreakdownError(
      "invoice creation calendar context is invalid",
    );
  }
  const invoiceNumber = invoice.invoice_number || invoice.id.substring(0, 8);

  return `
<!DOCTYPE html>
<html>
<head>
  <style>
    body { font-family: Arial, sans-serif; max-width: 800px; margin: 0 auto; padding: 40px; }
    .header { text-align: center; border-bottom: 2px solid #333; padding-bottom: 20px; }
    .header h1 { margin: 0; color: #2563eb; }
    .details { display: flex; justify-content: space-between; margin: 30px 0; }
    .table { width: 100%; border-collapse: collapse; margin: 20px 0; }
    .table th, .table td { border: 1px solid #ddd; padding: 12px; text-align: left; }
    .table th { background: #f8f9fa; }
    .total { text-align: right; font-size: 1.2em; font-weight: bold; margin-top: 20px; }
    .footer { margin-top: 50px; text-align: center; font-size: 12px; color: #666; }
  </style>
</head>
<body>
  <div class="header">
    <h1>INVOICE</h1>
    <p>BrightPath School Management</p>
  </div>
  <div class="details">
    <div><strong>Bill To:</strong><br>${
    escapeInvoiceHtml(invoice.tenant?.name || "Customer")
  }</div>
    <div style="text-align: right;">
      <strong>Invoice #:</strong> ${escapeInvoiceHtml(invoiceNumber)}<br>
      <strong>Date:</strong> ${
    createdDay ? escapeInvoiceHtml(formatCalendarDay(createdDay)) : "Unknown"
  }<br>
      <strong>Due Date:</strong> ${
    invoice.due_date
      ? escapeInvoiceHtml(formatCalendarDay(invoice.due_date))
      : "Upon Receipt"
  }
    </div>
  </div>
  <table class="table">
    <thead><tr><th>Description</th><th>Billing period</th><th style="text-align: right;">Amount</th></tr></thead>
    <tbody>${rows}
    </tbody>
  </table>
  <div class="total">
    <p>Subtotal: ${formatInvoiceMoney(invoice.amount, breakdown.currency)}</p>
    ${
    toInvoiceAmount(invoice.tax_amount) > 0
      ? `<p>Tax: ${
        formatInvoiceMoney(invoice.tax_amount, breakdown.currency)
      }</p>`
      : ""
  }
    <p>Total: ${
    formatInvoiceTotal(
      invoice.total_amount,
      invoice.amount,
      breakdown.currency,
    )
  }</p>
    <p style="color: ${invoice.status === "paid" ? "green" : "red"}">Status: ${
    escapeInvoiceHtml((invoice.status || "pending").toUpperCase())
  }</p>
  </div>
  <div class="footer"><p>Thank you for your business!</p><p>Questions? Contact support@brightpath.edu</p></div>
</body>
</html>`;
}
