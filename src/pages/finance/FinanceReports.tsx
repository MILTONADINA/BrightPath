import { useState } from "react";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import DescriptionIcon from "@mui/icons-material/Description";
import DownloadIcon from "@mui/icons-material/Download";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import ExcelJS from "exceljs";
import type {
  InvoiceWithStudentRelations,
  PaymentWithInvoiceRelations,
} from "@/types/database";

const FinanceReports = () => {
  const navigate = useNavigate();
  const { profile } = useAuth();
  const [showExportDialog, setShowExportDialog] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [exportFormat, setExportFormat] = useState<"excel" | "csv">("excel");
  const [dateRange, setDateRange] = useState({
    start: "",
    end: "",
  });

  // Fetch invoices for export
  const { data: invoices, isLoading: isLoadingInvoices } = useQuery({
    queryKey: [
      "finance-export-invoices",
      profile?.school_id,
      dateRange.start,
      dateRange.end,
    ],
    queryFn: async () => {
      if (!profile?.school_id) return [];

      let query = supabase
        .from("invoices")
        .select(
          `
          id,
          invoice_number,
          total_amount,
          paid_amount,
          status,
          due_date,
          created_at,
          students!inner(
            admission_number,
            profiles!inner(full_name, email)
          ),
          terms(name),
          payments(id, amount, method, paid_at, status)
        `
        )
        .eq("students.profiles.school_id", profile.school_id);

      if (dateRange.start) {
        query = query.gte("created_at", dateRange.start);
      }
      if (dateRange.end) {
        query = query.lte("created_at", dateRange.end);
      }

      const { data, error } = await query.order("created_at", {
        ascending: false,
      });

      if (error) throw error;
      return data || [];
    },
    enabled: !!profile?.school_id,
  });

  // Fetch payments for export
  const { data: payments } = useQuery({
    queryKey: [
      "finance-export-payments",
      profile?.school_id,
      dateRange.start,
      dateRange.end,
    ],
    queryFn: async () => {
      if (!profile?.school_id) return [];

      let query = supabase
        .from("payments")
        .select(
          `
          id,
          amount,
          method,
          status,
          paid_at,
          payment_reference,
          invoice_id,
          invoices!inner(
            invoice_number,
            students!inner(
              admission_number,
              profiles!inner(full_name, school_id)
            )
          )
        `
        )
        .eq("invoices.students.profiles.school_id", profile.school_id);

      if (dateRange.start) {
        query = query.gte("paid_at", dateRange.start);
      }
      if (dateRange.end) {
        query = query.lte("paid_at", dateRange.end);
      }

      const { data, error } = await query.order("paid_at", {
        ascending: false,
      });

      if (error) throw error;
      return data || [];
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

      // Prepare invoice data
      const invoiceData = (invoices as InvoiceWithStudentRelations[]).map(
        (invoice) => {
          return {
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
          };
        }
      );

      // Prepare payment data
      const paymentData =
        (payments as PaymentWithInvoiceRelations[] | undefined)?.map(
          (payment) => {
            return {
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
            };
          }
        ) || [];

      if (exportFormat === "excel") {
        const workbook = new ExcelJS.Workbook();

        // Add summary sheet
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

        // Add invoices sheet
        const invoicesWs = workbook.addWorksheet("Invoices");
        if (invoiceData.length > 0) {
          invoicesWs.addRow(Object.keys(invoiceData[0]));
          invoiceData.forEach((row) => invoicesWs.addRow(Object.values(row)));
        }

        // Add payments sheet if available
        if (paymentData.length > 0) {
          const paymentsWs = workbook.addWorksheet("Payments");
          paymentsWs.addRow(Object.keys(paymentData[0]));
          paymentData.forEach((row) => paymentsWs.addRow(Object.values(row)));
        }

        // Download file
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
        // CSV export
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

  const [showStatementDialog, setShowStatementDialog] = useState(false);
  const [selectedStudent, setSelectedStudent] = useState<string>("");
  const [isGeneratingStatement, setIsGeneratingStatement] = useState(false);

  // Fetch students for statement generation
  const { data: students } = useQuery({
    queryKey: ["students-for-statements", profile?.school_id],
    queryFn: async () => {
      if (!profile?.school_id) return [];

      const { data, error } = await supabase
        .from("students")
        .select(
          `
          id,
          admission_number,
          profiles!inner(full_name, email, school_id)
        `
        )
        .eq("profiles.school_id", profile.school_id)
        .order("admission_number");

      if (error) throw error;
      return data || [];
    },
    enabled: !!profile?.school_id,
  });

  // Fetch student invoices and payments for statement
  const { data: statementData, isLoading: isLoadingStatement } = useQuery({
    queryKey: ["student-statement", selectedStudent],
    queryFn: async () => {
      if (!selectedStudent || !profile?.school_id) return null;

      const [invoicesResult, paymentsResult] = await Promise.all([
        supabase
          .from("invoices")
          .select(
            `
            id,
            invoice_number,
            total_amount,
            paid_amount,
            status,
            due_date,
            created_at,
            terms(name),
            invoice_items(description, amount)
          `
          )
          .eq("student_id", selectedStudent)
          .order("created_at", { ascending: false }),
        supabase
          .from("payments")
          .select(
            `
            id,
            amount,
            method,
            status,
            paid_at,
            payment_reference,
            invoice_id,
            invoices(invoice_number)
          `
          )
          .eq("student_id", selectedStudent)
          .order("paid_at", { ascending: false }),
      ]);

      if (invoicesResult.error) throw invoicesResult.error;
      if (paymentsResult.error) throw paymentsResult.error;

      const totalInvoiced =
        invoicesResult.data?.reduce(
          (sum, inv) => sum + (inv.total_amount || 0),
          0
        ) || 0;
      const totalPaid =
        invoicesResult.data?.reduce(
          (sum, inv) => sum + (inv.paid_amount || 0),
          0
        ) || 0;
      const totalOutstanding = totalInvoiced - totalPaid;

      return {
        invoices: invoicesResult.data || [],
        payments: paymentsResult.data || [],
        summary: {
          totalInvoiced,
          totalPaid,
          totalOutstanding,
        },
      };
    },
    enabled: !!selectedStudent && !!profile?.school_id,
  });

  const handleGenerateStatements = () => {
    setShowStatementDialog(true);
  };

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

      // Generate HTML for statement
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

      // Create blob and trigger download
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

      // Trigger print dialog for PDF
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

  const handleViewAnalysis = () => {
    navigate("/finance/analytics");
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Finance Reports</h1>
          <p className="text-muted-foreground">
            Statements, aging, and collection efficiency
          </p>
        </div>
        <Button onClick={() => setShowExportDialog(true)}>
          <DownloadIcon className="mr-2 h-4 w-4" />
          Export Report
        </Button>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <DescriptionIcon className="h-5 w-5" />
              Statements
            </CardTitle>
            <CardDescription>Student account statements</CardDescription>
          </CardHeader>
          <CardContent>
            <Button
              variant="outline"
              className="w-full"
              onClick={handleGenerateStatements}
            >
              Generate Statements
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TrendingUpIcon className="h-5 w-5" />
              Collection Analysis
            </CardTitle>
            <CardDescription>Aging and efficiency metrics</CardDescription>
          </CardHeader>
          <CardContent>
            <Button
              variant="outline"
              className="w-full"
              onClick={handleViewAnalysis}
            >
              View Analysis
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* Export Dialog */}
      <Dialog open={showExportDialog} onOpenChange={setShowExportDialog}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>Export Finance Report</DialogTitle>
            <DialogDescription>
              Export invoices, payments, and financial data in your preferred
              format
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="format">Export Format</Label>
              <Select
                value={exportFormat}
                onValueChange={(value: "excel" | "csv") =>
                  setExportFormat(value)
                }
              >
                <SelectTrigger id="format">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="excel">Excel (.xlsx)</SelectItem>
                  <SelectItem value="csv">CSV (.csv)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="start-date">Start Date (Optional)</Label>
                <Input
                  id="start-date"
                  type="date"
                  value={dateRange.start}
                  onChange={(e) =>
                    setDateRange({ ...dateRange, start: e.target.value })
                  }
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="end-date">End Date (Optional)</Label>
                <Input
                  id="end-date"
                  type="date"
                  value={dateRange.end}
                  onChange={(e) =>
                    setDateRange({ ...dateRange, end: e.target.value })
                  }
                />
              </div>
            </div>
            {isLoadingInvoices && (
              <div className="flex items-center justify-center py-4">
                <LoadingSpinner />
                <span className="ml-2 text-sm text-muted-foreground">
                  Loading data...
                </span>
              </div>
            )}
            {!isLoadingInvoices && invoices && (
              <div className="rounded-lg bg-muted p-3 text-sm">
                <p>
                  <strong>{invoices.length}</strong> invoice
                  {invoices.length !== 1 ? "s" : ""} found
                  {dateRange.start || dateRange.end
                    ? " for selected date range"
                    : ""}
                </p>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setShowExportDialog(false)}
            >
              Cancel
            </Button>
            <Button
              onClick={handleExport}
              disabled={
                isExporting ||
                isLoadingInvoices ||
                !invoices ||
                invoices.length === 0
              }
            >
              {isExporting ? (
                <>
                  <LoadingSpinner className="mr-2 h-4 w-4" />
                  Exporting...
                </>
              ) : (
                <>
                  <DownloadIcon className="mr-2 h-4 w-4" />
                  Export
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Statement Generation Dialog */}
      <Dialog open={showStatementDialog} onOpenChange={setShowStatementDialog}>
        <DialogContent className="sm:max-w-[600px]">
          <DialogHeader>
            <DialogTitle>Generate Student Account Statement</DialogTitle>
            <DialogDescription>
              Select a student to generate their account statement with invoices
              and payment history
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="student-select">Select Student</Label>
              <Select
                value={selectedStudent}
                onValueChange={setSelectedStudent}
              >
                <SelectTrigger id="student-select">
                  <SelectValue placeholder="Choose a student" />
                </SelectTrigger>
                <SelectContent>
                  {students?.map((student) => (
                    <SelectItem key={student.id} value={student.id}>
                      {student.profiles?.full_name || "Unknown"} (
                      {student.admission_number || "N/A"})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {isLoadingStatement && selectedStudent && (
              <div className="flex items-center justify-center py-4">
                <LoadingSpinner />
                <span className="ml-2 text-sm text-muted-foreground">
                  Loading statement data...
                </span>
              </div>
            )}

            {!isLoadingStatement && statementData && selectedStudent && (
              <div className="space-y-4">
                <div className="rounded-lg bg-muted p-4">
                  <h4 className="font-medium mb-2">Account Summary</h4>
                  <div className="space-y-1 text-sm">
                    <div className="flex justify-between">
                      <span>Total Invoiced:</span>
                      <strong>
                        KES{" "}
                        {statementData.summary.totalInvoiced.toLocaleString()}
                      </strong>
                    </div>
                    <div className="flex justify-between">
                      <span>Total Paid:</span>
                      <strong>
                        KES {statementData.summary.totalPaid.toLocaleString()}
                      </strong>
                    </div>
                    <div className="flex justify-between">
                      <span>Outstanding:</span>
                      <strong
                        className={
                          statementData.summary.totalOutstanding > 0
                            ? "text-destructive"
                            : ""
                        }
                      >
                        KES{" "}
                        {statementData.summary.totalOutstanding.toLocaleString()}
                      </strong>
                    </div>
                  </div>
                </div>
                <div className="text-sm text-muted-foreground">
                  <p>
                    {statementData.invoices.length} invoice
                    {statementData.invoices.length !== 1 ? "s" : ""} •{" "}
                    {statementData.payments.length} payment
                    {statementData.payments.length !== 1 ? "s" : ""}
                  </p>
                </div>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setShowStatementDialog(false)}
            >
              Cancel
            </Button>
            <Button
              onClick={handleGenerateStatementPDF}
              disabled={
                isGeneratingStatement ||
                !selectedStudent ||
                isLoadingStatement ||
                !statementData
              }
            >
              {isGeneratingStatement ? (
                <>
                  <LoadingSpinner className="mr-2 h-4 w-4" />
                  Generating...
                </>
              ) : (
                <>
                  <DescriptionIcon className="mr-2 h-4 w-4" />
                  Generate Statement
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default FinanceReports;
