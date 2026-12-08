import { useMutation } from '@tanstack/react-query';
import { formatDbDate } from '@/lib/db-calendar-date';
import { downloadDayLabel, downloadText } from '@/lib/utils/download';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { requirePermission } from '@/lib/authorization/checkPermissions';
import { logAuditEvent } from '@/lib/audit/auditLogger';
import { buildCsv } from '@/lib/csv/serializeCsv';
import { subtractExactMoney, sumExactMoney } from '@/lib/exact-money';

interface Invoice {
  id?: string;
  invoice_number?: string;
  organization_id?: string | null;
  tenant_id?: string | null;
  billing_period_start?: string;
  billing_period_end?: string;
  created_at?: string;
  issued_at?: string | null;
  paid_date?: string;
  due_date?: string | null;
  subtotal?: string;
  tax_amount?: string;
  amount?: string;
  total_amount?: string;
  paid_amount?: string;
  status: string;
}
interface Payment {
  payment_reference: string;
  subscription_invoice_id: string;
  paid_at?: string;
  created_at: string;
  amount: string;
  payment_method: string;
  transaction_ref?: string;
  phone_number?: string;
  status: string;
}
interface BillingHistory {
  created_at: string;
  event_type: string;
  entity_type: string;
  description: string;
}

export function useBillingExport() {
  const { profile } = useAuth();

  const exportInvoices = useMutation({
    mutationFn: async (invoices: Invoice[]) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error('Not authenticated');
      await requirePermission(profile.id, 'read', 'billing_exports');
      const csvContent = buildCsv(generateInvoiceCSV(invoices), { lineEnding: '\n' });
      downloadText(csvContent, `invoices-${downloadDayLabel()}.csv`, 'text/csv;charset=utf-8;');
      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: 'billing.invoices_exported',
        entityType: 'billing_export',
        details: { count: invoices.length },
      });
    },
    onSuccess: () => {
      toast.success('Invoices exported successfully');
    },
    onError: (error: Error) => {
      toast.error(`Export failed: ${error.message}`);
    },
  });

  const exportPayments = useMutation({
    mutationFn: async (payments: Payment[]) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error('Not authenticated');
      await requirePermission(profile.id, 'read', 'billing_exports');
      const csvContent = buildCsv(generatePaymentCSV(payments), { lineEnding: '\n' });
      downloadText(csvContent, `payments-${downloadDayLabel()}.csv`, 'text/csv;charset=utf-8;');
      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: 'billing.payments_exported',
        entityType: 'billing_export',
        details: { count: payments.length },
      });
    },
    onSuccess: () => {
      toast.success('Payments exported successfully');
    },
    onError: (error: Error) => {
      toast.error(`Export failed: ${error.message}`);
    },
  });

  const exportBillingHistory = useMutation({
    mutationFn: async (history: BillingHistory[]) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error('Not authenticated');
      await requirePermission(profile.id, 'read', 'billing_exports');
      const csvContent = buildCsv(generateHistoryCSV(history), { lineEnding: '\n' });
      downloadText(
        csvContent,
        `billing-history-${downloadDayLabel()}.csv`,
        'text/csv;charset=utf-8;'
      );
      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: 'billing.history_exported',
        entityType: 'billing_export',
        details: { count: history.length },
      });
    },
    onSuccess: () => {
      toast.success('Billing history exported successfully');
    },
    onError: (error: Error) => {
      toast.error(`Export failed: ${error.message}`);
    },
  });

  const exportRevenueReport = useMutation({
    mutationFn: async (data: { invoices: Invoice[]; startDate: string; endDate: string }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error('Not authenticated');
      await requirePermission(profile.id, 'read', 'billing_exports');
      const csvContent = buildCsv(
        generateRevenueReportCSV(data.invoices, data.startDate, data.endDate),
        { lineEnding: '\n' }
      );
      downloadText(
        csvContent,
        `revenue-report-${data.startDate}-to-${data.endDate}.csv`,
        'text/csv;charset=utf-8;'
      );
      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: 'billing.revenue_report_exported',
        entityType: 'billing_export',
        details: { startDate: data.startDate, endDate: data.endDate, count: data.invoices.length },
      });
    },
    onSuccess: () => {
      toast.success('Revenue report exported successfully');
    },
    onError: (error: Error) => {
      toast.error(`Export failed: ${error.message}`);
    },
  });

  return { exportInvoices, exportPayments, exportBillingHistory, exportRevenueReport };
}

function generateInvoiceCSV(invoices: Invoice[]): unknown[][] {
  const headers = [
    'Invoice Number',
    'Organization',
    'Billing Period Start',
    'Billing Period End',
    'Issue Date',
    'Due Date',
    'Subtotal',
    'Tax Amount',
    'Total Amount',
    'Paid Amount',
    'Balance',
    'Status',
  ];
  const rows = invoices.map((inv) => {
    const total = inv.total_amount ?? inv.amount ?? '0.00';
    const paid = inv.status === 'paid' ? total : (inv.paid_amount ?? '0.00');
    const issueDate = inv.issued_at ?? inv.created_at ?? inv.paid_date ?? inv.due_date;
    return [
      inv.invoice_number ?? inv.id ?? '',
      inv.organization_id ?? inv.tenant_id ?? '',
      inv.billing_period_start ?? '',
      inv.billing_period_end ?? '',
      issueDate ? new Date(issueDate).toLocaleDateString() : '',
      formatDbDate(inv.due_date, 'PP', ''),
      inv.subtotal ?? '0.00',
      inv.tax_amount ?? '0.00',
      total,
      paid,
      subtractExactMoney(total, paid) ?? '',
      inv.status,
    ];
  });
  return [headers, ...rows];
}

function generatePaymentCSV(payments: Payment[]): unknown[][] {
  const headers = [
    'Payment Reference',
    'Invoice ID',
    'Date',
    'Amount',
    'Method',
    'Transaction Reference',
    'Phone Number',
    'Status',
  ];
  const rows = payments.map((payment) => [
    payment.payment_reference,
    payment.subscription_invoice_id,
    payment.paid_at
      ? new Date(payment.paid_at).toLocaleDateString()
      : new Date(payment.created_at).toLocaleDateString(),
    payment.amount,
    payment.payment_method,
    payment.transaction_ref || '',
    payment.phone_number || '',
    payment.status,
  ]);
  return [headers, ...rows];
}

function generateHistoryCSV(history: BillingHistory[]): unknown[][] {
  const headers = ['Date', 'Event Type', 'Entity Type', 'Description'];
  const rows = history.map((item) => [
    new Date(item.created_at).toLocaleString(),
    item.event_type,
    item.entity_type,
    item.description,
  ]);
  return [headers, ...rows];
}

function generateRevenueReportCSV(
  invoices: Invoice[],
  _startDate: string,
  _endDate: string
): unknown[][] {
  const headers = ['Period', 'Total Invoiced', 'Total Collected', 'Outstanding', 'Invoice Count'];
  const monthlyData = new Map<string, { invoiced: string; collected: string; count: number }>();
  invoices.forEach((inv) => {
    const timestamp = inv.created_at ?? inv.issued_at ?? inv.paid_date ?? inv.due_date;
    if (!timestamp) return;
    const month = new Date(timestamp).toISOString().substring(0, 7);
    const existing = monthlyData.get(month) || { invoiced: '0.00', collected: '0.00', count: 0 };
    const total = inv.total_amount ?? inv.amount ?? '0.00';
    const paid = inv.status === 'paid' ? total : (inv.paid_amount ?? '0.00');
    monthlyData.set(month, {
      invoiced: sumExactMoney([existing.invoiced, total], 'monthly invoiced export'),
      collected: sumExactMoney([existing.collected, paid], 'monthly collected export'),
      count: existing.count + 1,
    });
  });
  const rows = Array.from(monthlyData.entries()).map(([month, data]) => [
    month,
    data.invoiced,
    data.collected,
    subtractExactMoney(data.invoiced, data.collected) ?? '',
    data.count,
  ]);
  return [headers, ...rows];
}
