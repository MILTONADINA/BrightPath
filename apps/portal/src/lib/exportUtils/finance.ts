import { format } from "date-fns";
import { exportToExcel } from "./excelCore";
import { formatDbDate } from "@/lib/db-calendar-date";

/**
 * Export invoices to Excel
 */
export async function exportInvoices(invoices: unknown[]) {
  const data = (
    invoices as Array<{
      invoice_number: string;
      students?: {
        profiles?: { full_name?: string };
        admission_number?: string;
        guardian_name?: string;
        guardian_phone?: string;
      };
      terms?: { name?: string };
      total_amount: number;
      paid_amount?: number;
      status: string;
      due_date?: string;
      created_at: string;
      notes?: string;
    }>
  ).map((invoice) => ({
    "Invoice Number": invoice.invoice_number,
    "Student Name": invoice.students?.profiles?.full_name || "N/A",
    "Admission Number": invoice.students?.admission_number || "N/A",
    "Guardian Name": invoice.students?.guardian_name || "N/A",
    "Guardian Phone": invoice.students?.guardian_phone || "N/A",
    Term: invoice.terms?.name || "N/A",
    "Total Amount": invoice.total_amount,
    "Paid Amount": invoice.paid_amount || 0,
    Balance: invoice.total_amount - (invoice.paid_amount || 0),
    Status: invoice.status,
    "Due Date": invoice.due_date
      ? formatDbDate(invoice.due_date, "yyyy-MM-dd")
      : "N/A",
    "Created Date": format(new Date(invoice.created_at), "yyyy-MM-dd"),
    Notes: invoice.notes || "",
  }));

  await exportToExcel(data, "invoices", "Invoices");
}

/**
 * Export payments to Excel
 */
export async function exportPayments(payments: unknown[]) {
  const data = (
    payments as Array<{
      payment_reference: string;
      invoices?: {
        invoice_number?: string;
        students?: {
          profiles?: { full_name?: string };
          admission_number?: string;
        };
      };
      amount: number;
      method: string;
      status: string;
      transaction_id?: string;
      paid_at?: string;
      created_at: string;
      notes?: string;
    }>
  ).map((payment) => ({
    "Payment Reference": payment.payment_reference,
    "Invoice Number": payment.invoices?.invoice_number || "N/A",
    "Student Name": payment.invoices?.students?.profiles?.full_name || "N/A",
    "Admission Number": payment.invoices?.students?.admission_number || "N/A",
    Amount: payment.amount,
    Method: payment.method,
    Status: payment.status,
    "Transaction ID": payment.transaction_id || "N/A",
    "Payment Date": payment.paid_at
      ? format(new Date(payment.paid_at), "yyyy-MM-dd HH:mm")
      : format(new Date(payment.created_at), "yyyy-MM-dd HH:mm"),
    Notes: payment.notes || "",
  }));

  await exportToExcel(data, "payments", "Payments");
}

/**
 * Export fee profiles to Excel
 */
export async function exportFeeProfiles(profiles: unknown[]) {
  const data = (
    profiles as Array<{
      name: string;
      description?: string;
      amount: number;
      is_mandatory: boolean;
      class_sections?: { name?: string };
      terms?: { name?: string };
      created_at: string;
    }>
  ).map((profile) => ({
    "Profile Name": profile.name,
    Description: profile.description || "",
    Amount: profile.amount,
    Type: profile.is_mandatory ? "Mandatory" : "Optional",
    "Class Section": profile.class_sections?.name || "All Classes",
    Term: profile.terms?.name || "All Terms",
    "Created Date": format(new Date(profile.created_at), "yyyy-MM-dd"),
  }));

  await exportToExcel(data, "fee_profiles", "Fee Profiles");
}
