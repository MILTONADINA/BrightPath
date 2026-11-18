import { useState } from 'react';
import AttachMoneyIcon from '@mui/icons-material/AttachMoney';
import DownloadIcon from '@mui/icons-material/Download';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useQuery } from '@tanstack/react-query';
import { fetchFinancialReportByTerm, fetchFinancialReportTerms } from '@/lib/api/financial';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';
import { exportToExcel } from '@/lib/excel-utils';
import { officialReportExportSource } from '@/lib/cohort-exports/client-export-gate';
import { Alert, Box } from '@mui/material';
import { ReportDatasetState } from './ReportDatasetState';
import { FinancialReportSummaryCards } from './FinancialReportSummaryCards';
import { useTenantConfig } from '@/hooks/useTenantConfig';
import { isPastDueDay, tenantToday } from '@/lib/date/tenant-day';
import { compareExactMoney, subtractExactMoney } from '@/lib/exact-money';

export function FinancialReportCard() {
  const { profile } = useAuth();
  const { locale, isLoading: tenantConfigLoading } = useTenantConfig();
  const [selectedTerm, setSelectedTerm] = useState('');
  const [reportType, setReportType] = useState('summary');

  const termsQuery = useQuery({
    queryKey: ['financial-report-terms', profile?.tenant_id],
    queryFn: fetchFinancialReportTerms,
    enabled: !!profile?.tenant_id,
  });

  const financialQuery = useQuery({
    queryKey: ['financial-report', selectedTerm, profile?.school_id],
    queryFn: () => fetchFinancialReportByTerm(selectedTerm),
    enabled: !!selectedTerm && !!profile?.school_id,
  });
  const terms = termsQuery.data ?? [];
  const financialData = financialQuery.data;
  const handleExport = async () => {
    if (!financialData || !financialData.invoices) {
      toast.error('No data to export');
      return;
    }
    if (financialData.mixedCurrency) {
      toast.error('Filter this report to one currency before exporting totals');
      return;
    }
    if (
      financialData.totalExpected === null ||
      financialData.totalCollected === null ||
      financialData.totalOutstanding === null ||
      financialData.collectionRate === null ||
      financialData.currency === null
    ) {
      toast.error('Financial totals are unavailable for export');
      return;
    }
    const invoices = financialData.invoices;
    if (tenantConfigLoading) {
      toast.error('Tenant timezone is still loading; retry the export shortly');
      return;
    }
    const tenantDay = tenantToday(locale.timezone);
    const isOverdue = (inv: (typeof invoices)[number]) =>
      inv.status === 'overdue' ||
      (isPastDueDay(inv.due_date, tenantDay) &&
        compareExactMoney(
          subtractExactMoney(inv.total_amount, inv.amount_paid ?? '0.00'),
          '0.00',
        ) === 1);
    // The Report Type selector controls summary, overdue, or detailed rows.
    let exportData: Record<string, string | number>[];
    let sheetName: string;
    if (reportType === 'summary') {
      exportData = [
        {
          'Total Expected': financialData.totalExpected,
          Collected: financialData.totalCollected,
          Outstanding: financialData.totalOutstanding,
          Currency: financialData.currency,
          'Collection Rate': `${financialData.collectionRate}%`,
          Invoices: invoices.length,
          Pending: financialData.pendingCount,
          Overdue: financialData.overdueCount,
        },
      ];
      sheetName = 'Summary';
    } else {
      const rows = reportType === 'overdue' ? invoices.filter(isOverdue) : invoices;
      exportData = rows.map((inv) => ({
        Student: inv.student_name || 'N/A',
        'Admission No.': inv.admission_number || 'N/A',
        'Invoice No.': inv.invoice_number || 'N/A',
        Currency: inv.currency ?? 'Not recorded',
        'Total Amount': inv.total_amount,
        'Paid Amount': inv.amount_paid ?? '0.00',
        Outstanding:
          subtractExactMoney(inv.total_amount, inv.amount_paid ?? '0.00') ??
          'Amount unavailable',
        Status: inv.status ?? '',
        'Due Date': inv.due_date || 'N/A',
      }));
      sheetName = reportType === 'overdue' ? 'Overdue Invoices' : 'Financial Report';
    }

    if (exportData.length === 0) {
      toast.error('No matching invoices to export');
      return;
    }

    try {
      // FR-008/FR-009: an official report is never generated in the browser when the
      // cohort-export flag is ON; the gate refuses and no file is built (false).
      const built = await exportToExcel(
        exportData,
        `financial_report_${reportType}_${Date.now()}`,
        sheetName,
        officialReportExportSource('Financial report'),
      );
      if (built !== false) toast.success('Financial report exported successfully');
    } catch {
      toast.error('Failed to export report');
    }
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
      <Card>
        <CardHeader>
          <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <AttachMoneyIcon sx={{ height: 20, width: 20 }} />
            Financial Reports
          </CardTitle>
          <CardDescription>
            Fee collection, outstanding balances, and payment trends
          </CardDescription>
        </CardHeader>
        <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 2 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="term">Academic Term</Label>
              <Select
                value={selectedTerm}
                onValueChange={setSelectedTerm}
                disabled={termsQuery.isLoading || Boolean(termsQuery.error) || terms.length === 0}
              >
                <SelectTrigger id="term">
                  <SelectValue placeholder="Select term" />
                </SelectTrigger>
                <SelectContent>
                  {terms?.map((term) => (
                    <SelectItem key={term.id} value={term.id}>
                      {term.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Box>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="report-type">Report Type</Label>
              <Select value={reportType} onValueChange={setReportType}>
                <SelectTrigger id="report-type">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="summary">Summary</SelectItem>
                  <SelectItem value="detailed">Detailed</SelectItem>
                  <SelectItem value="overdue">Overdue Only</SelectItem>
                </SelectContent>
              </Select>
            </Box>
          </Box>

          <ReportDatasetState
            isLoading={termsQuery.isLoading}
            error={termsQuery.error}
            isEmpty={termsQuery.isSuccess && terms.length === 0}
            loadingLabel="Loading academic terms…"
            errorTitle="Academic terms unavailable"
            errorMessage="Academic terms could not be loaded for this report."
            emptyMessage="No academic terms are available for financial reports."
            onRetry={() => {
              void termsQuery.refetch();
            }}
          />

          {selectedTerm && (
            <>
              <ReportDatasetState
                isLoading={financialQuery.isLoading}
                error={financialQuery.error}
                isEmpty={financialQuery.isSuccess && !financialData}
                loadingLabel="Loading financial report…"
                errorTitle="Financial report unavailable"
                errorMessage="Financial data could not be loaded. Retry before exporting."
                emptyMessage="No financial data is available for the selected term."
                onRetry={() => {
                  void financialQuery.refetch();
                }}
              />
              <Button
                onClick={() => { void handleExport(); }}
                disabled={
                  tenantConfigLoading ||
                  financialQuery.isLoading ||
                  Boolean(financialQuery.error) ||
                  !financialData
                }
                title={
                  financialQuery.error
                    ? 'Financial report unavailable; retry before exporting'
                    : undefined
                }
              >
                <DownloadIcon sx={{ mr: 1, height: 16, width: 16 }} />
                Export Report
              </Button>
            </>
          )}
        </CardContent>
      </Card>

      {financialData?.mixedCurrency && !financialQuery.error && (
        <Alert severity="warning" sx={{ mb: 2 }}>
          This term has invoices in more than one currency. Monetary totals are unavailable until
          the report is filtered to one currency.
        </Alert>
      )}

      {financialData && !financialQuery.error && (
        <FinancialReportSummaryCards data={financialData} />
      )}
    </Box>
  );
}
