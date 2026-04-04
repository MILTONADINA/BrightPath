import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import {
  fetchInvoicesForExport,
  fetchPaymentsForExport,
  fetchStudentsForStatements,
  fetchStudentStatement,
} from "@/lib/api/financial";
import { toast } from "sonner";

import type {
  InvoiceWithStudentRelations,
  PaymentWithInvoiceRelations,
} from "@/types/database";

export function useFinanceExport() {
  const { profile } = useAuth();
  const [showExportDialog, setShowExportDialog] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [exportFormat, setExportFormat] = useState<"excel" | "csv">("excel");
  const [dateRange, setDateRange] = useState({ start: "", end: "" });

  const { data: invoices, isLoading: isLoadingInvoices } = useQuery({
    queryKey: [
      "finance-export-invoices",
      profile?.school_id,
      dateRange.start,
      dateRange.end,
    ],
    queryFn: async () => {
      if (!profile?.school_id) return [];
      return fetchInvoicesForExport({
        fromDate: dateRange.start || undefined,
        toDate: dateRange.end || undefined,
      });
    },
    enabled: !!profile?.school_id,
  });

  const { data: payments } = useQuery({
    queryKey: [
      "finance-export-payments",
      profile?.school_id,
      dateRange.start,
      dateRange.end,
    ],
    queryFn: async () => {
      if (!profile?.school_id) return [];
      return fetchPaymentsForExport({
        fromDate: dateRange.start || undefined,
        toDate: dateRange.end || undefined,
      });
    },
    enabled: !!profile?.school_id,
  });

  const handleExport = async () => {
    if (!invoices || invoices.length === 0) {
      toast.error("No data to export");
      return;
    }

    setIsExporting(true);
    try {
      const timestamp = new Date().toISOString().split("T")[0];
      const filename = `finance_report_${timestamp}`;

      const invoiceData = (invoices as InvoiceWithStudentRelations[]).map(
        (invoice) => ({
          "Invoice Number": invoice.invoice_number || "N/A",
          "Student Name": invoice.students?.profiles?.full_name || "N/A",
          "Admission Number": invoice.students?.admission_number || "N/A",
          "Student Email": invoice.students?.profiles?.email || "N/A",
          "Total Amount": invoice.total_amount || 0,
          "Paid Amount": invoice.paid_amount || 0,
          Outstanding:
            (invoice.total_amount || 0) - (invoice.paid_amount || 0),
          Status: invoice.status || "N/A",
          "Due Date": invoice.due_date
            ? new Date(invoice.due_date).toLocaleDateString()
            : "N/A",
          Term: invoice.terms?.name || "N/A",
          "Created At": invoice.created_at
            ? new Date(invoice.created_at).toLocaleDateString()
            : "N/A",
        })
      );

      const paymentData =
        (payments as PaymentWithInvoiceRelations[] | undefined)?.map(
          (payment) => ({
            "Payment Reference": payment.payment_reference || "N/A",
            "Invoice Number": payment.invoices?.invoice_number || "N/A",
            "Student Name":
              payment.invoices?.students?.profiles?.full_name || "N/A",
            "Admission Number":
              payment.invoices?.students?.admission_number || "N/A",
            Amount: payment.amount || 0,
            Method: payment.method || "N/A",
            Status: payment.status || "N/A",
            "Paid At": payment.paid_at
              ? new Date(payment.paid_at).toLocaleDateString()
              : "N/A",
          })
        ) || [];

      if (exportFormat === "excel") {
        const ExcelJS = await import("exceljs");
        const workbook = new ExcelJS.Workbook();

        const summaryWs = workbook.addWorksheet("Summary");
        summaryWs.addRow(["Metric", "Value"]);
        summaryWs.addRow(["Total Invoices", invoices.length]);
        summaryWs.addRow([
          "Total Expected",
          (invoices as InvoiceWithStudentRelations[]).reduce(
            (sum, inv) => sum + (inv.total_amount || 0),
            0
          ),
        ]);
        summaryWs.addRow([
          "Total Collected",
          (invoices as InvoiceWithStudentRelations[]).reduce(
            (sum, inv) => sum + (inv.paid_amount || 0),
            0
          ),
        ]);
        summaryWs.addRow([
          "Total Outstanding",
          (invoices as InvoiceWithStudentRelations[]).reduce(
            (sum, inv) =>
              sum + ((inv.total_amount || 0) - (inv.paid_amount || 0)),
            0
          ),
        ]);

        const invoicesWs = workbook.addWorksheet("Invoices");
        if (invoiceData.length > 0) {
          invoicesWs.addRow(Object.keys(invoiceData[0]));
          invoiceData.forEach((row) => invoicesWs.addRow(Object.values(row)));
        }

        if (paymentData.length > 0) {
          const paymentsWs = workbook.addWorksheet("Payments");
          paymentsWs.addRow(Object.keys(paymentData[0]));
          paymentData.forEach((row) => paymentsWs.addRow(Object.values(row)));
        }

        const buffer = await workbook.xlsx.writeBuffer();
        const blob = new Blob([buffer], {
          type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = `${filename}.xlsx`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
        toast.success("Financial report exported successfully");
      } else {
        const csvContent = [
          Object.keys(invoiceData[0] || {}).join(","),
          ...invoiceData.map((row) => Object.values(row).join(",")),
        ].join("\n");

        const blob = new Blob([csvContent], {
          type: "text/csv;charset=utf-8;",
        });
        const link = document.createElement("a");
        link.href = URL.createObjectURL(blob);
        link.download = `${filename}.csv`;
        link.click();
        toast.success("Financial report exported successfully");
      }

      setShowExportDialog(false);
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : "Failed to export report";
      const { prodConsole } = await import("@/lib/production-logger");
      prodConsole.error("Failed to export finance report:", error);
      toast.error(`Failed to export report: ${errorMessage}`);
    } finally {
      setIsExporting(false);
    }
  };

  return {
    showExportDialog,
    setShowExportDialog,
    isExporting,
    exportFormat,
    setExportFormat,
    dateRange,
    setDateRange,
    invoices,
    isLoadingInvoices,
    handleExport,
  };
}

export function useStatementGeneration() {
  const { profile } = useAuth();
  const [showStatementDialog, setShowStatementDialog] = useState(false);
  const [selectedStudent, setSelectedStudent] = useState<string>("");
  const [isGeneratingStatement, setIsGeneratingStatement] = useState(false);

  const { data: students } = useQuery({
    queryKey: ["students-for-statements", profile?.school_id],
    queryFn: () => fetchStudentsForStatements(profile!.school_id!),
    enabled: !!profile?.school_id,
  });

  const { data: statementData, isLoading: isLoadingStatement } = useQuery({
    queryKey: ["student-statement", selectedStudent],
    queryFn: async () => {
      if (!selectedStudent) return null;
      const result = await fetchStudentStatement(selectedStudent);
      return {
        invoices: result.invoices || [],
        payments: result.payments || [],
        summary: {
          totalInvoiced: result.summary.totalInvoiced,
          totalPaid: result.summary.totalPaid,
          totalOutstanding: result.summary.totalOutstanding,
        },
      };
    },
    enabled: !!selectedStudent && !!profile?.school_id,
  });

  const handleGenerateStatementPDF = async () => {
    if (!selectedStudent || !statementData) {
      toast.error("Please select a student");
      return;
    }

    setIsGeneratingStatement(true);
    try {
      const student = students?.find((s) => s.id === selectedStudent);
      if (!student) {
        toast.error("Student not found");
        return;
      }

      const htmlContent = `
        <!DOCTYPE html>
        <html>
          <head>
            <meta charset="utf-8">
            <title>Account Statement - ${
              student.profiles?.full_name || "Student"
            }</title>
            <style>
              body { font-family: Arial, sans-serif; margin: 40px; line-height: 1.6; }
              .header { text-align: center; margin-bottom: 30px; border-bottom: 2px solid #333; padding-bottom: 20px; }
              .student-info { margin-bottom: 30px; }
              .summary { background-color: #f9f9f9; padding: 20px; margin: 20px 0; border-radius: 5px; }
              .summary-row { display: flex; justify-content: space-between; margin: 10px 0; }
              table { width: 100%; border-collapse: collapse; margin: 20px 0; }
              th, td { border: 1px solid #ddd; padding: 12px; text-align: left; }
              th { background-color: #f2f2f2; font-weight: bold; }
              .amount { text-align: right; }
              .footer { margin-top: 40px; text-align: center; color: #666; font-size: 12px; }
            </style>
          </head>
          <body>
            <div class="header">
              <h1>Account Statement</h1>
              <p>${new Date().toLocaleDateString()}</p>
            </div>

            <div class="student-info">
              <h2>${student.profiles?.full_name || "Student"}</h2>
              <p><strong>Admission Number:</strong> ${
                student.admission_number || "N/A"
              }</p>
              <p><strong>Email:</strong> ${student.profiles?.email || "N/A"}</p>
            </div>

            <div class="summary">
              <h3>Account Summary</h3>
              <div class="summary-row">
                <span>Total Invoiced:</span>
                <strong>KES ${statementData.summary.totalInvoiced.toLocaleString()}</strong>
              </div>
              <div class="summary-row">
                <span>Total Paid:</span>
                <strong>KES ${statementData.summary.totalPaid.toLocaleString()}</strong>
              </div>
              <div class="summary-row">
                <span>Outstanding Balance:</span>
                <strong>KES ${statementData.summary.totalOutstanding.toLocaleString()}</strong>
              </div>
            </div>

            <h3>Invoices</h3>
            <table>
              <thead>
                <tr>
                  <th>Invoice #</th>
                  <th>Term</th>
                  <th>Total Amount</th>
                  <th>Paid Amount</th>
                  <th>Outstanding</th>
                  <th>Status</th>
                  <th>Due Date</th>
                </tr>
              </thead>
              <tbody>
                ${(statementData.invoices as InvoiceWithStudentRelations[])
                  .map((invoice) => {
                    const outstanding =
                      (invoice.total_amount || 0) - (invoice.paid_amount || 0);
                    return `
                    <tr>
                      <td>${invoice.invoice_number || "N/A"}</td>
                      <td>${invoice.terms?.name || "N/A"}</td>
                      <td class="amount">KES ${(
                        invoice.total_amount || 0
                      ).toLocaleString()}</td>
                      <td class="amount">KES ${(
                        invoice.paid_amount || 0
                      ).toLocaleString()}</td>
                      <td class="amount">KES ${outstanding.toLocaleString()}</td>
                      <td>${invoice.status || "N/A"}</td>
                      <td>${
                        invoice.due_date
                          ? new Date(invoice.due_date).toLocaleDateString()
                          : "N/A"
                      }</td>
                    </tr>
                  `;
                  })
                  .join("")}
              </tbody>
            </table>

            <h3>Payment History</h3>
            <table>
              <thead>
                <tr>
                  <th>Payment Reference</th>
                  <th>Invoice #</th>
                  <th>Amount</th>
                  <th>Method</th>
                  <th>Status</th>
                  <th>Date</th>
                </tr>
              </thead>
              <tbody>
                ${(statementData.payments as PaymentWithInvoiceRelations[])
                  .map((payment) => {
                    return `
                    <tr>
                      <td>${payment.payment_reference || "N/A"}</td>
                      <td>${payment.invoices?.invoice_number || "N/A"}</td>
                      <td class="amount">KES ${(
                        payment.amount || 0
                      ).toLocaleString()}</td>
                      <td>${payment.method || "N/A"}</td>
                      <td>${payment.status || "N/A"}</td>
                      <td>${
                        payment.paid_at
                          ? new Date(payment.paid_at).toLocaleDateString()
                          : "N/A"
                      }</td>
                    </tr>
                  `;
                  })
                  .join("")}
              </tbody>
            </table>

            <div class="footer">
              <p>Generated on ${new Date().toLocaleString()}</p>
              <p>This is a computer-generated statement. Please contact the school for any discrepancies.</p>
            </div>
          </body>
        </html>
      `;

      const blob = new Blob([htmlContent], { type: "text/html" });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `statement_${student.admission_number || student.id}_${
        new Date().toISOString().split("T")[0]
      }.html`;
      document.body.appendChild(link);
      link.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(link);

      const printWindow = window.open(url, "_blank");
      if (printWindow) {
        printWindow.onload = () => {
          printWindow.print();
        };
      }

      toast.success(
        "Statement generated successfully. Use browser print to save as PDF."
      );
      setShowStatementDialog(false);
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : "Failed to generate statement";
      const { prodConsole } = await import("@/lib/production-logger");
      prodConsole.error("Failed to generate statement:", error);
      toast.error(`Failed to generate statement: ${errorMessage}`);
    } finally {
      setIsGeneratingStatement(false);
    }
  };

  return {
    showStatementDialog,
    setShowStatementDialog,
    selectedStudent,
    setSelectedStudent,
    isGeneratingStatement,
    isLoadingStatement,
    students,
    statementData,
    handleGenerateStatementPDF,
  };
}
