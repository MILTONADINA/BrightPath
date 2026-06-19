import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import {
  fetchInvoicesForExport,
  fetchPaymentsForExport,
} from "@/lib/api/financial";
import { toast } from "sonner";
import { neutralizeSpreadsheetValue } from "@/lib/spreadsheet-safe";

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
          invoiceData.forEach((row) =>
            invoicesWs.addRow(Object.values(row).map(neutralizeSpreadsheetValue))
          );
        }

        if (paymentData.length > 0) {
          const paymentsWs = workbook.addWorksheet("Payments");
          paymentsWs.addRow(Object.keys(paymentData[0]));
          paymentData.forEach((row) =>
            paymentsWs.addRow(Object.values(row).map(neutralizeSpreadsheetValue))
          );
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
          ...invoiceData.map((row) =>
            Object.values(row).map(neutralizeSpreadsheetValue).join(",")
          ),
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
