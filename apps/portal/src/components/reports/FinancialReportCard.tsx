import { useState } from "react";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import DownloadIcon from "@mui/icons-material/Download";
import ErrorIcon from "@mui/icons-material/Error";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useQuery } from "@tanstack/react-query";
import {
  fetchAcademicYears,
  fetchFinancialReportByTerm,
} from "@/lib/api/financial";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { exportToExcel } from "@/lib/excel-utils";
import { Alert, Box } from "@mui/material";
import { formatFeeAggregate, resolveNamedFeeCurrency } from "@/lib/fee-currency";
import { ReportDatasetState } from "./ReportDatasetState";

export function FinancialReportCard() {
  const { profile } = useAuth();
  const [selectedTerm, setSelectedTerm] = useState("");
  const [reportType, setReportType] = useState("summary");

  // Fetch academic years
  const termsQuery = useQuery({
    queryKey: ["academic-years", profile?.tenant_id],
    queryFn: fetchAcademicYears,
    enabled: !!profile?.tenant_id,
  });

  // Fetch financial data
  const financialQuery = useQuery({
    queryKey: ["financial-report", selectedTerm, profile?.school_id],
    queryFn: () => fetchFinancialReportByTerm(selectedTerm),
    enabled: !!selectedTerm && !!profile?.school_id,
  });
  const terms = termsQuery.data ?? [];
  const financialData = financialQuery.data;

  const reportCurrency = financialData?.mixedCurrency
    ? { kind: "mixed" as const }
    : resolveNamedFeeCurrency(financialData?.currency);
  const fmtMoney = (amount: number) => formatFeeAggregate(amount, reportCurrency);
  const handleExport = async () => {
    if (!financialData || !financialData.invoices) {
      toast.error("No data to export");
      return;
    }
    if (financialData.mixedCurrency) {
      toast.error("Filter this report to one currency before exporting totals");
      return;
    }

    const invoices = financialData.invoices;
    // due_date is a calendar day, so compare local YYYY-MM-DD values.
    const today = new Date();
    const todayKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
    const isOverdue = (inv: (typeof invoices)[number]) =>
      inv.status === "overdue" ||
      (!!inv.due_date &&
        inv.due_date < todayKey &&
        inv.total_amount - (inv.amount_paid || 0) > 0);

    // The Report Type selector controls summary, overdue, or detailed rows.
    let exportData: Record<string, string | number>[];
    let sheetName: string;
    if (reportType === "summary") {
      exportData = [
        {
          "Total Expected": financialData.totalExpected,
          Collected: financialData.totalCollected,
          Outstanding: financialData.totalOutstanding,
          Currency: financialData.currency,
          "Collection Rate": `${financialData.collectionRate}%`,
          Invoices: invoices.length,
          Pending: financialData.pendingCount,
          Overdue: financialData.overdueCount,
        },
      ];
      sheetName = "Summary";
    } else {
      const rows =
        reportType === "overdue" ? invoices.filter(isOverdue) : invoices;
      exportData = rows.map((inv) => ({
        Student: inv.student_name || "N/A",
        "Admission No.": inv.admission_number || "N/A",
        "Invoice No.": inv.invoice_number || "N/A",
        Currency: financialData.currency,
        "Total Amount": inv.total_amount,
        "Paid Amount": inv.amount_paid || 0,
        Outstanding: inv.total_amount - (inv.amount_paid || 0),
        Status: inv.status ?? "",
        "Due Date": inv.due_date || "N/A",
      }));
      sheetName = reportType === "overdue" ? "Overdue Invoices" : "Financial Report";
    }

    if (exportData.length === 0) {
      toast.error("No matching invoices to export");
      return;
    }

    try {
      await exportToExcel(
        exportData,
        `financial_report_${reportType}_${Date.now()}`,
        sheetName
      );
      toast.success("Financial report exported successfully");
    } catch {
      toast.error("Failed to export report");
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
              <Label htmlFor="term">Academic Year / Term</Label>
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
            loadingLabel="Loading academic years…"
            errorTitle="Academic years unavailable"
            errorMessage="Academic years could not be loaded for this report."
            emptyMessage="No academic years are available for financial reports."
            onRetry={() => { void termsQuery.refetch(); }}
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
                onRetry={() => { void financialQuery.refetch(); }}
              />
              <Button
                onClick={handleExport}
                disabled={financialQuery.isLoading || Boolean(financialQuery.error) || !financialData}
                title={financialQuery.error ? "Financial report unavailable; retry before exporting" : undefined}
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
          This term has invoices in more than one currency. Monetary totals are
          unavailable until the report is filtered to one currency.
        </Alert>
      )}

      {financialData && !financialQuery.error && (
        <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { md: 'repeat(4, 1fr)' } }}>
          <Card>
            <CardHeader sx={{ pb: 1.5 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>
                  Total Expected
                </CardTitle>
                <AttachMoneyIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
              </Box>
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
                {fmtMoney(financialData.totalExpected)}
              </Box>
              <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>
                {financialData.invoices.length} invoices
              </Box>
            </CardContent>
          </Card>

          <Card>
            <CardHeader sx={{ pb: 1.5 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Collected</CardTitle>
                <CheckCircleIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
              </Box>
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'success.main' }}>
                {fmtMoney(financialData.totalCollected)}
              </Box>
              <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>
                {financialData.collectionRate}% collection rate
              </Box>
            </CardContent>
          </Card>

          <Card>
            <CardHeader sx={{ pb: 1.5 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>
                  Outstanding
                </CardTitle>
                <ErrorIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
              </Box>
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'warning.main' }}>
                {fmtMoney(financialData.totalOutstanding)}
              </Box>
              <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>
                {financialData.pendingCount} pending
              </Box>
            </CardContent>
          </Card>

          <Card>
            <CardHeader sx={{ pb: 1.5 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Overdue</CardTitle>
                <TrendingUpIcon sx={{ height: 16, width: 16, color: 'error.main' }} />
              </Box>
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'error.main' }}>
                {financialData.overdueCount}
              </Box>
              <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>
                Invoices past due date
              </Box>
            </CardContent>
          </Card>
        </Box>
      )}
    </Box>
  );
}
