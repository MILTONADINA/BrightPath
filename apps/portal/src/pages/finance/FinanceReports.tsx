import DownloadIcon from "@mui/icons-material/Download";
import Box from "@mui/material/Box";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { useFinanceExport, useStatementGeneration } from "@/hooks/useFinanceExport";
import { ReportExportDialog } from "@/components/finance/ReportExportDialog";
import { StatementDialog } from "@/components/finance/StatementDialog";
import { RecordPaymentLink } from "./RecordPaymentLink";
import { ReportCards } from "@/components/finance/ReportCards";

const FinanceReports = () => {
  const navigate = useNavigate();

  const {
    showExportDialog,
    setShowExportDialog,
    isExporting,
    exportFormat,
    setExportFormat,
    dateRange,
    setDateRange,
    invoices,
    isLoadingInvoices,
    invoicesError,
    refetchInvoices,
    isLoadingPayments,
    paymentsError,
    refetchPayments,
    handleExport,
  } = useFinanceExport();

  const {
    showStatementDialog,
    setShowStatementDialog,
    selectedStudent,
    setSelectedStudent,
    isGeneratingStatement,
    isLoadingStudents,
    isLoadingStatement,
    students,
    studentsError,
    refetchStudents,
    statementData,
    statementError,
    refetchStatement,
    handleGenerateStatementPDF,
  } = useStatementGeneration();

  const handleViewAnalysis = () => {
    void navigate("/finance/analytics"); // navigate result is handled by the router
  };

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 3 }}>
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <Box>
          <Box component="h1" sx={{ fontSize: "1.875rem", fontWeight: 700 }}>
            Finance Reports
          </Box>
          <Box component="p" sx={{ color: "text.secondary" }}>
            Statements, aging, and collection efficiency
          </Box>
        </Box>
        <Button onClick={() => setShowExportDialog(true)}>
          <DownloadIcon sx={{ mr: 1, height: 16, width: 16 }} />
          Export Report
        </Button>
      </Box>

      <ReportCards
        onGenerateStatements={() => setShowStatementDialog(true)}
        onViewAnalysis={handleViewAnalysis}
      />

      <ReportExportDialog
        open={showExportDialog}
        onOpenChange={setShowExportDialog}
        exportFormat={exportFormat}
        onExportFormatChange={setExportFormat}
        dateRange={dateRange}
        onDateRangeChange={setDateRange}
        isLoadingInvoices={isLoadingInvoices}
        isLoadingPayments={isLoadingPayments}
        invoiceCount={invoices?.length}
        invoicesError={invoicesError}
        onRetryInvoices={() => { void refetchInvoices(); }}
        paymentsError={paymentsError}
        onRetryPayments={() => { void refetchPayments(); }}
        isExporting={isExporting}
        onExport={() => { void handleExport(); /* handleExport catches its own errors */ }}
      />

      <StatementDialog
        studentAction={selectedStudent ? <RecordPaymentLink studentId={selectedStudent} /> : null}
        open={showStatementDialog}
        onOpenChange={setShowStatementDialog}
        students={students}
        selectedStudent={selectedStudent}
        onStudentChange={setSelectedStudent}
        isLoadingStudents={isLoadingStudents}
        studentsError={studentsError}
        onRetryStudents={() => { void refetchStudents(); }}
        isLoadingStatement={isLoadingStatement}
        statementError={statementError}
        onRetryStatement={() => { void refetchStatement(); }}
        statementData={statementData}
        isGeneratingStatement={isGeneratingStatement}
        onGenerate={() => { void handleGenerateStatementPDF(); /* handleGenerateStatementPDF catches its own errors */ }}
      />
    </Box>
  );
};

export default FinanceReports;
