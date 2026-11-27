import { format } from "date-fns";
import { exportToExcel } from "./excelCore";
import { formatDbDate } from "@/lib/db-calendar-date";
import { subtractExactMoney } from "@/lib/exact-money";

/**
 * Export invoices to Excel
 */
export async function exportInvoices(invoices: unknown[]) {
  const data = (
    invoices as Array<{
      invoice_number: string;
      students?: {
        first_name?: string | null;
        last_name?: string | null;
        admission_number?: string | null;
      };
      terms?: { name?: string };
      total_amount: string;
      paid_amount?: string;
      status: string;
      due_date?: string;
      created_at: string;
      notes?: string;
    }>
  ).map((invoice) => ({
    "Invoice Number": invoice.invoice_number,
    "Student Name": invoice.students
      ? [invoice.students.first_name, invoice.students.last_name].filter(Boolean).join(" ") || "N/A"
      : "N/A",
    "Admission Number": invoice.students?.admission_number || "N/A",
    Term: invoice.terms?.name || "N/A",
    "Total Amount": invoice.total_amount,
    "Paid Amount": invoice.paid_amount || "0.00",
    Balance: subtractExactMoney(invoice.total_amount, invoice.paid_amount || "0.00") ?? "",
    Status: invoice.status,
    "Due Date": invoice.due_date
      ? formatDbDate(invoice.due_date, "yyyy-MM-dd")
      : "N/A",
    "Created Date": format(new Date(invoice.created_at), "yyyy-MM-dd"),
    Notes: invoice.notes || "",
  }));

  return exportToExcel(data, "invoices", "Invoices");
}

/**
 * Export payments to Excel
 */
export async function exportPayments(payments: unknown[]) {
  const data = (
    payments as Array<{
      receipt_number: string;
      payment_reference?: string | null;
      invoices?: { invoice_number?: string } | null;
      students?: {
        first_name?: string | null;
        last_name?: string | null;
        admission_number?: string | null;
      } | null;
      amount: string;
      currency?: string | null;
      payment_method: string;
      status: string;
      payment_date: string;
      created_at: string;
      notes?: string;
    }>
  ).map((payment) => ({
    "Receipt Number": payment.receipt_number,
    "Payment Reference": payment.payment_reference || "N/A",
    "Invoice Number": payment.invoices?.invoice_number || "N/A",
    "Student Name": payment.students
      ? [payment.students.first_name, payment.students.last_name].filter(Boolean).join(" ") || "N/A"
      : "N/A",
    "Admission Number": payment.students?.admission_number || "N/A",
    Amount: payment.amount,
    Currency: payment.currency || "N/A",
    Method: payment.payment_method,
    Status: payment.status,
    // payments.payment_date is @db.Date: preserve the authoritative calendar
    // label and never manufacture a time from created_at.
    "Payment Date": formatDbDate(payment.payment_date, "yyyy-MM-dd", "N/A"),
    Notes: payment.notes || "",
  }));

  return exportToExcel(data, "payments", "Payments");
}

/**
 * Export fee profiles to Excel
 */
export async function exportFeeProfiles(profiles: unknown[]) {
  const data = (
    profiles as Array<{
      name: string;
      description?: string;
      amount: string;
      is_mandatory: boolean;
      grade_level_id?: string | null;
      grade_levels?: { name?: string } | null;
      billing_frequency: string;
      created_at: string;
    }>
  ).map((profile) => ({
    "Profile Name": profile.name,
    Description: profile.description || "",
    Amount: profile.amount,
    Type: profile.is_mandatory ? "Mandatory" : "Optional",
    "Grade Level": profile.grade_levels?.name || (profile.grade_level_id ? "N/A" : "All grades"),
    "Billing Frequency": profile.billing_frequency.replace(/_/g, " "),
    "Created Date": format(new Date(profile.created_at), "yyyy-MM-dd"),
  }));

  return exportToExcel(data, "fee_profiles", "Fee Profiles");
}
