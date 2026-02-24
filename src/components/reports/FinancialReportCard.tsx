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
  fetchAcademicYearsBySchool,
  fetchFinancialReportByTerm,
} from "@/lib/api/financial";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { exportToExcel } from "@/lib/excel-utils";
import type { InvoiceWithStudent } from "@/types/database";

export function FinancialReportCard() {
  const { profile } = useAuth();
  const [selectedTerm, setSelectedTerm] = useState("");
  const [reportType, setReportType] = useState("summary");

  // Fetch academic years
  const { data: terms } = useQuery({
    queryKey: ["academic-years", profile?.school_id],
    queryFn: () => fetchAcademicYearsBySchool(profile!.school_id!),
    enabled: !!profile?.school_id,
  });

  // Fetch financial data
  const { data: financialData, isLoading } = useQuery({
    queryKey: ["financial-report", selectedTerm, profile?.school_id],
    queryFn: () => fetchFinancialReportByTerm(selectedTerm),
    enabled: !!selectedTerm && !!profile?.school_id,
  });

  const handleExport = async () => {
    if (!financialData || !financialData.invoices) {
      toast.error("No data to export");
      return;
    }

    const exportData = financialData.invoices.map(
      (inv: InvoiceWithStudent) => ({
        Student: inv.students?.profiles?.full_name || "N/A",
        "Total Amount": inv.total_amount,
        "Paid Amount": inv.paid_amount || 0,
        Outstanding: inv.total_amount - (inv.paid_amount || 0),
        Status: inv.status,
        "Due Date": inv.due_date || "N/A",
      })
    );

    try {
      await exportToExcel(
        exportData,
        `financial_report_${Date.now()}`,
        "Financial Report"
      );
      toast.success("Financial report exported successfully");
    } catch (error) {
      toast.error("Failed to export report");
    }
  };

  return (
    <div className="space-y-5">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <AttachMoneyIcon className="h-5 w-5" />
            Financial Reports
          </CardTitle>
          <CardDescription>
            Fee collection, outstanding balances, and payment trends
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="term">Academic Year / Term</Label>
              <Select value={selectedTerm} onValueChange={setSelectedTerm}>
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
            </div>

            <div className="space-y-2">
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
            </div>
          </div>

          {selectedTerm && (
            <Button
              onClick={handleExport}
              disabled={isLoading || !financialData}
            >
              <DownloadIcon className="mr-2 h-4 w-4" />
              Export Report
            </Button>
          )}
        </CardContent>
      </Card>

      {financialData && (
        <div className="grid gap-4 md:grid-cols-4">
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-medium">
                  Total Expected
                </CardTitle>
                <AttachMoneyIcon className="h-4 w-4 text-muted-foreground" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {new Intl.NumberFormat("en-US", {
                  style: "currency",
                  currency: "USD",
                }).format(financialData.totalExpected)}
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                {financialData.invoices.length} invoices
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-medium">Collected</CardTitle>
                <CheckCircleIcon className="h-4 w-4 text-success" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-success">
                {new Intl.NumberFormat("en-US", {
                  style: "currency",
                  currency: "USD",
                }).format(financialData.totalCollected)}
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                {financialData.collectionRate}% collection rate
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-medium">
                  Outstanding
                </CardTitle>
                <ErrorIcon className="h-4 w-4 text-warning" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-warning">
                {new Intl.NumberFormat("en-US", {
                  style: "currency",
                  currency: "USD",
                }).format(financialData.totalOutstanding)}
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                {financialData.pendingCount} pending
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-medium">Overdue</CardTitle>
                <TrendingUpIcon className="h-4 w-4 text-destructive" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-destructive">
                {financialData.overdueCount}
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                Invoices past due date
              </p>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
