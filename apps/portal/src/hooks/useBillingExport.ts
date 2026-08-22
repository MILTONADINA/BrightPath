import { useMutation } from "@tanstack/react-query";
import { formatDbDate } from "@/lib/db-calendar-date";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { requirePermission } from "@/lib/authorization/checkPermissions";
import { logAuditEvent } from "@/lib/audit/auditLogger";
import { neutralizeSpreadsheetValue } from "@/lib/spreadsheet-safe";

interface Invoice { invoice_number: string; organization_id: string; billing_period_start: string; billing_period_end: string; created_at: string; issued_at?: string; due_date?: string; subtotal?: number; tax_amount?: number; total_amount: number; paid_amount?: number; status: string; }
interface Payment { payment_reference: string; subscription_invoice_id: string; paid_at?: string; created_at: string; amount: number; payment_method: string; transaction_ref?: string; phone_number?: string; status: string; }
interface BillingHistory { created_at: string; event_type: string; entity_type: string; description: string; }

export function useBillingExport() {
  const { profile } = useAuth();

  const exportInvoices = useMutation({
    mutationFn: async (invoices: Invoice[]) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "read", "billing_exports");
      const csvContent = generateInvoiceCSV(invoices);
      downloadCSV(csvContent, `invoices-${new Date().toISOString().split('T')[0]}.csv`);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "billing.invoices_exported", entityType: "billing_export", details: { count: invoices.length } });
    },
    onSuccess: () => { toast.success("Invoices exported successfully"); },
    onError: (error: Error) => { toast.error(`Export failed: ${error.message}`); },
  });

  const exportPayments = useMutation({
    mutationFn: async (payments: Payment[]) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "read", "billing_exports");
      const csvContent = generatePaymentCSV(payments);
      downloadCSV(csvContent, `payments-${new Date().toISOString().split('T')[0]}.csv`);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "billing.payments_exported", entityType: "billing_export", details: { count: payments.length } });
    },
    onSuccess: () => { toast.success("Payments exported successfully"); },
    onError: (error: Error) => { toast.error(`Export failed: ${error.message}`); },
  });

  const exportBillingHistory = useMutation({
    mutationFn: async (history: BillingHistory[]) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "read", "billing_exports");
      const csvContent = generateHistoryCSV(history);
      downloadCSV(csvContent, `billing-history-${new Date().toISOString().split('T')[0]}.csv`);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "billing.history_exported", entityType: "billing_export", details: { count: history.length } });
    },
    onSuccess: () => { toast.success("Billing history exported successfully"); },
    onError: (error: Error) => { toast.error(`Export failed: ${error.message}`); },
  });

  const exportRevenueReport = useMutation({
    mutationFn: async (data: { invoices: Invoice[]; startDate: string; endDate: string }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "read", "billing_exports");
      const csvContent = generateRevenueReportCSV(data.invoices, data.startDate, data.endDate);
      downloadCSV(csvContent, `revenue-report-${data.startDate}-to-${data.endDate}.csv`);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "billing.revenue_report_exported", entityType: "billing_export", details: { startDate: data.startDate, endDate: data.endDate, count: data.invoices.length } });
    },
    onSuccess: () => { toast.success("Revenue report exported successfully"); },
    onError: (error: Error) => { toast.error(`Export failed: ${error.message}`); },
  });

  return { exportInvoices, exportPayments, exportBillingHistory, exportRevenueReport };
}

function generateInvoiceCSV(invoices: Invoice[]): string {
  const headers = ['Invoice Number', 'Organization', 'Billing Period Start', 'Billing Period End', 'Issue Date', 'Due Date', 'Subtotal', 'Tax Amount', 'Total Amount', 'Paid Amount', 'Balance', 'Status'];
  const rows = invoices.map(inv => [inv.invoice_number, inv.organization_id, inv.billing_period_start, inv.billing_period_end, inv.issued_at ? new Date(inv.issued_at).toLocaleDateString() : new Date(inv.created_at).toLocaleDateString(), formatDbDate(inv.due_date, "PP", ""), inv.subtotal ?? 0, inv.tax_amount ?? 0, inv.total_amount, inv.paid_amount || 0, inv.total_amount - (inv.paid_amount || 0), inv.status]);
  return [headers, ...rows].map(row => row.map(neutralizeSpreadsheetValue).join(',')).join('\n');
}

function generatePaymentCSV(payments: Payment[]): string {
  const headers = ['Payment Reference', 'Invoice ID', 'Date', 'Amount', 'Method', 'Transaction Reference', 'Phone Number', 'Status'];
  const rows = payments.map(payment => [payment.payment_reference, payment.subscription_invoice_id, payment.paid_at ? new Date(payment.paid_at).toLocaleDateString() : new Date(payment.created_at).toLocaleDateString(), payment.amount, payment.payment_method, payment.transaction_ref || '', payment.phone_number || '', payment.status]);
  return [headers, ...rows].map(row => row.map(neutralizeSpreadsheetValue).join(',')).join('\n');
}

function generateHistoryCSV(history: BillingHistory[]): string {
  const headers = ['Date', 'Event Type', 'Entity Type', 'Description'];
  const rows = history.map(item => [new Date(item.created_at).toLocaleString(), item.event_type, item.entity_type, `"${neutralizeSpreadsheetValue(item.description).replace(/"/g, '""')}"`]);
  return [headers, ...rows].map(row => row.map(neutralizeSpreadsheetValue).join(',')).join('\n');
}

function generateRevenueReportCSV(invoices: Invoice[], _startDate: string, _endDate: string): string {
  const headers = ['Period', 'Total Invoiced', 'Total Collected', 'Outstanding', 'Invoice Count'];
  const monthlyData = new Map<string, { invoiced: number; collected: number; count: number }>();
  invoices.forEach(inv => { const month = new Date(inv.created_at).toISOString().substring(0, 7); const existing = monthlyData.get(month) || { invoiced: 0, collected: 0, count: 0 }; monthlyData.set(month, { invoiced: existing.invoiced + inv.total_amount, collected: existing.collected + (inv.paid_amount || 0), count: existing.count + 1 }); });
  const rows = Array.from(monthlyData.entries()).map(([month, data]) => [month, data.invoiced, data.collected, data.invoiced - data.collected, data.count]);
  return [headers, ...rows].map(row => row.join(',')).join('\n');
}

function downloadCSV(content: string, filename: string) {
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  const url = URL.createObjectURL(blob);
  link.setAttribute('href', url); link.setAttribute('download', filename); link.style.visibility = 'hidden';
  document.body.appendChild(link); link.click(); document.body.removeChild(link);
}
