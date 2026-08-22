import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import {
  fetchInvoicesForExport,
  fetchPaymentsForExport,
} from "@/lib/api/financial";
import { toast } from "sonner";
import { neutralizeSpreadsheetValue } from "@/lib/spreadsheet-safe";
import { buildFinanceWorkbook } from "./buildFinanceWorkbook";
import { INVOICE_STATUS } from "@/lib/constants/finance";
import { formatDbDate } from "@/lib/db-calendar-date";

import type {
  InvoiceExportRow,
  PaymentWithInvoiceRelations,
} from "@/types/database";

const COLLECTIBLE_INVOICE_STATUSES = new Set<string>([
  INVOICE_STATUS.PENDING,
  INVOICE_STATUS.PARTIAL,
  INVOICE_STATUS.PAID,
  INVOICE_STATUS.OVERDUE,
]);

function encodeCsvCell(value: unknown): string {
  const safeValue = neutralizeSpreadsheetValue(value);
  const text = safeValue === null || safeValue === undefined ? "" : String(safeValue);
  return `"${text.replace(/"/g, '""')}"`;
}

export function useFinanceExport() {
  const { profile } = useAuth();
  const [showExportDialog, setShowExportDialog] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [exportFormat, setExportFormat] = useState<"excel" | "csv">("excel");
  const [dateRange, setDateRange] = useState({ start: "", end: "" });

  const {
    data: invoices,
    isLoading: isLoadingInvoices,
    error: invoicesError,
    refetch: refetchInvoices,
  } = useQuery({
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

  const {
    data: payments,
    isLoading: isLoadingPayments,
    error: paymentsError,
    refetch: refetchPayments,
  } = useQuery({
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
    if (invoicesError || isLoadingInvoices || invoices === undefined) {
      toast.error("Invoice data is unavailable. Retry before exporting a complete report.");
      return;
    }
    if (paymentsError || isLoadingPayments || payments === undefined) {
      toast.error("Payment data is unavailable. Retry before exporting a complete report.");
      return;
    }
    if (!invoices || invoices.length === 0) {
      toast.error("No data to export");
      return;
    }

    setIsExporting(true);
    try {
      const timestamp = new Date().toISOString().split("T")[0];
      const filename = `finance_report_${timestamp}`;

      const invoiceRows = invoices as InvoiceExportRow[];
      const collectibleInvoiceRows = invoiceRows.filter((invoice) =>
        COLLECTIBLE_INVOICE_STATUSES.has(invoice.status),
      );
      const invoiceData = invoiceRows.map((invoice) => ({
        "Invoice Number": invoice.invoice_number || "N/A",
        "Student Name": invoice.student_name || "N/A",
        "Admission Number": invoice.admission_number || "N/A",
        "Student Email": invoice.student_email || "N/A",
        // An exported amount without its unit is not a sum of money, and this
        // file is read in a spreadsheet far away from any UI that could supply
        // one. invoices.currency is per ROW: a tenant that switched units holds
        // both, so a single header label would be a guess.
        Currency: invoice.currency || "KES",
        "Total Amount": invoice.total_amount || 0,
        "Paid Amount": invoice.amount_paid || 0,
        Outstanding: COLLECTIBLE_INVOICE_STATUSES.has(invoice.status)
          ? (invoice.total_amount || 0) - (invoice.amount_paid || 0)
          : 0,
        Status: invoice.status || "N/A",
        "Due Date": invoice.due_date
          ? formatDbDate(invoice.due_date, "PP")
          : "N/A",
        Term: invoice.term_name || "N/A",
        "Created At": invoice.created_at
          ? new Date(invoice.created_at).toLocaleDateString()
          : "N/A",
      }));

      const paymentData =
        (payments as PaymentWithInvoiceRelations[] | undefined)?.map(
          (payment) => {
            const studentName = [
              payment.students?.first_name,
              payment.students?.last_name,
            ].filter(Boolean).join(" ");
            return {
              "Payment Reference": payment.payment_reference || "N/A",
              "Invoice Number": payment.invoices?.invoice_number || "N/A",
              "Student Name": studentName || "N/A",
              "Admission Number": payment.students?.admission_number || "N/A",
              Currency: payment.currency || "KES",
              Amount: payment.amount || 0,
              Method: payment.payment_method ?? payment.method ?? "N/A",
              Status: payment.status || "N/A",
              // INV-TIME-001: payment_date is @db.Date; paid_at is an instant.
              // Do not collapse them into one Date-parsed alias.
              "Paid At": payment.payment_date
                ? formatDbDate(payment.payment_date, "P")
                : payment.paid_at
                  ? new Date(payment.paid_at).toLocaleDateString()
                  : "N/A",
            };
          }
        ) || [];

      if (exportFormat === "excel") {
        const workbook = await buildFinanceWorkbook({
          invoiceRows,
          collectibleInvoiceRows,
          invoiceData,
          paymentData,
        });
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
        const csvRows: unknown[][] = [
          [
            "Record Type", "Invoice Number", "Student Name", "Admission Number",
            "Student Email", "Currency", "Total Amount", "Paid Amount", "Outstanding",
            "Status", "Due Date", "Term", "Created At", "Payment Reference",
            "Amount", "Method", "Paid At",
          ],
          ...invoiceData.map((row) => [
            "Invoice",
            row["Invoice Number"],
            row["Student Name"],
            row["Admission Number"],
            row["Student Email"],
            row.Currency,
            row["Total Amount"],
            row["Paid Amount"],
            row.Outstanding,
            row.Status,
            row["Due Date"],
            row.Term,
            row["Created At"],
            "",
            "",
            "",
            "",
          ]),
          ...paymentData.map((row) => [
            "Payment",
            row["Invoice Number"],
            row["Student Name"],
            row["Admission Number"],
            "",
            row.Currency,
            "",
            "",
            "",
            row.Status,
            "",
            "",
            "",
            row["Payment Reference"],
            row.Amount,
            row.Method,
            row["Paid At"],
          ]),
        ];
        const csvContent = csvRows
          .map((row) => row.map(encodeCsvCell).join(","))
          .join("\n");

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
    invoicesError,
    refetchInvoices,
    isLoadingPayments,
    paymentsError,
    refetchPayments,
    handleExport,
  };
}
