import * as XLSX from "xlsx";
import { format } from "date-fns";

/**
 * Export data to Excel file
 */
export function exportToExcel<T extends Record<string, unknown>>(
  data: T[],
  fileName: string,
  sheetName: string = "Sheet1"
) {
  if (!data || data.length === 0) {
    throw new Error("No data to export");
  }

  // Create workbook and worksheet
  const worksheet = XLSX.utils.json_to_sheet(data);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName);

  // Auto-size columns
  const maxWidth = 50;
  const colWidths = Object.keys(data[0]).map((key) => {
    const maxLength = Math.max(
      key.length,
      ...data.map((row) => String(row[key] || "").length)
    );
    return { wch: Math.min(maxLength + 2, maxWidth) };
  });
  worksheet["!cols"] = colWidths;

  // Generate file
  const timestamp = format(new Date(), "yyyy-MM-dd_HHmmss");
  const fullFileName = `${fileName}_${timestamp}.xlsx`;
  XLSX.writeFile(workbook, fullFileName);
}

/**
 * Export invoices to Excel
 */
export function exportInvoices(invoices: unknown[]) {
  const data = (invoices as Array<{
    invoice_number: string;
    students?: {
      profiles?: { full_name?: string };
      admission_number?: string;
      guardian_name?: string;
      guardian_phone?: string;
    };
    terms?: { name?: string };
    total_amount: number;
    paid_amount?: number;
    status: string;
    due_date?: string;
    created_at: string;
    notes?: string;
  }>).map((invoice) => ({
    "Invoice Number": invoice.invoice_number,
    "Student Name": invoice.students?.profiles?.full_name || "N/A",
    "Admission Number": invoice.students?.admission_number || "N/A",
    "Guardian Name": invoice.students?.guardian_name || "N/A",
    "Guardian Phone": invoice.students?.guardian_phone || "N/A",
    "Term": invoice.terms?.name || "N/A",
    "Total Amount": invoice.total_amount,
    "Paid Amount": invoice.paid_amount || 0,
    "Balance": invoice.total_amount - (invoice.paid_amount || 0),
    "Status": invoice.status,
    "Due Date": invoice.due_date ? format(new Date(invoice.due_date), "yyyy-MM-dd") : "N/A",
    "Created Date": format(new Date(invoice.created_at), "yyyy-MM-dd"),
    "Notes": invoice.notes || "",
  }));

  exportToExcel(data, "invoices", "Invoices");
}

/**
 * Export payments to Excel
 */
export function exportPayments(payments: unknown[]) {
  const data = (payments as Array<{
    payment_reference: string;
    invoices?: {
      invoice_number?: string;
      students?: {
        profiles?: { full_name?: string };
        admission_number?: string;
      };
    };
    amount: number;
    method: string;
    status: string;
    transaction_id?: string;
    paid_at?: string;
    created_at: string;
    notes?: string;
  }>).map((payment) => ({
    "Payment Reference": payment.payment_reference,
    "Invoice Number": payment.invoices?.invoice_number || "N/A",
    "Student Name": payment.invoices?.students?.profiles?.full_name || "N/A",
    "Admission Number": payment.invoices?.students?.admission_number || "N/A",
    "Amount": payment.amount,
    "Method": payment.method,
    "Status": payment.status,
    "Transaction ID": payment.transaction_id || "N/A",
    "Payment Date": payment.paid_at
      ? format(new Date(payment.paid_at), "yyyy-MM-dd HH:mm")
      : format(new Date(payment.created_at), "yyyy-MM-dd HH:mm"),
    "Notes": payment.notes || "",
  }));

  exportToExcel(data, "payments", "Payments");
}

/**
 * Export fee profiles to Excel
 */
export function exportFeeProfiles(profiles: unknown[]) {
  const data = (profiles as Array<{
    name: string;
    description?: string;
    amount: number;
    is_mandatory: boolean;
    class_sections?: { name?: string };
    terms?: { name?: string };
    created_at: string;
  }>).map((profile) => ({
    "Profile Name": profile.name,
    "Description": profile.description || "",
    "Amount": profile.amount,
    "Type": profile.is_mandatory ? "Mandatory" : "Optional",
    "Class Section": profile.class_sections?.name || "All Classes",
    "Term": profile.terms?.name || "All Terms",
    "Created Date": format(new Date(profile.created_at), "yyyy-MM-dd"),
  }));

  exportToExcel(data, "fee_profiles", "Fee Profiles");
}

/**
 * Export grades to Excel
 */
export function exportGrades(grades: unknown[], assessmentName?: string) {
  const data = (grades as Array<{
    students?: {
      admission_number?: string;
      profiles?: { full_name?: string };
    };
    assessments?: {
      courses?: { name?: string; code?: string };
      name?: string;
      assessment_type?: string;
      total_marks?: number;
      terms?: { name?: string };
    };
    score: number;
    grade?: string;
    remarks?: string;
    submitted_at?: string;
  }>).map((grade, index) => ({
    "No.": index + 1,
    "Admission Number": grade.students?.admission_number || "N/A",
    "Student Name": grade.students?.profiles?.full_name || "N/A",
    "Course": grade.assessments?.courses?.name || "N/A",
    "Course Code": grade.assessments?.courses?.code || "N/A",
    "Assessment": grade.assessments?.name || "N/A",
    "Assessment Type": grade.assessments?.assessment_type || "N/A",
    "Score": grade.score,
    "Total Marks": grade.assessments?.total_marks || 0,
    "Percentage": ((grade.score / (grade.assessments?.total_marks || 1)) * 100).toFixed(2),
    "Grade": grade.grade || "",
    "Remarks": grade.remarks || "",
    "Term": grade.assessments?.terms?.name || "N/A",
    "Submitted Date": grade.submitted_at
      ? format(new Date(grade.submitted_at), "yyyy-MM-dd")
      : "N/A",
  }));

  const fileName = assessmentName
    ? `grades_${assessmentName.replace(/\s+/g, "_").toLowerCase()}`
    : "grades";
  exportToExcel(data, fileName, "Grades");
}

/**
 * Export assessment grades with statistics
 */
export function exportAssessmentGrades(
  grades: unknown[],
  assessment: {
    name: string;
    courses?: { name?: string };
    class_sections?: { name?: string };
    terms?: { name?: string };
    assessment_type: string;
    total_marks: number;
    date?: string;
  },
  stats?: {
    average: number;
    highest: number;
    lowest: number;
    passed: number;
    failed: number;
  }
) {
  const gradesData = (grades as Array<{
    students?: {
      admission_number?: string;
      profiles?: { full_name?: string };
    };
    score: number;
    grade?: string;
    remarks?: string;
  }>).map((grade, index) => ({
    "No.": index + 1,
    "Admission Number": grade.students?.admission_number || "N/A",
    "Student Name": grade.students?.profiles?.full_name || "N/A",
    "Score": grade.score,
    "Grade": grade.grade || "",
    "Remarks": grade.remarks || "",
  }));

  // Create workbook
  const workbook = XLSX.utils.book_new();

  // Add grades sheet
  const gradesSheet = XLSX.utils.json_to_sheet(gradesData);
  XLSX.utils.book_append_sheet(workbook, gradesSheet, "Grades");

  // Add summary sheet if stats provided
  if (stats) {
    const summaryData = [
      { Field: "Assessment", Value: assessment.name },
      { Field: "Course", Value: assessment.courses?.name || "N/A" },
      { Field: "Class", Value: assessment.class_sections?.name || "N/A" },
      { Field: "Term", Value: assessment.terms?.name || "N/A" },
      { Field: "Type", Value: assessment.assessment_type },
      { Field: "Total Marks", Value: assessment.total_marks },
      { Field: "Date", Value: assessment.date ? format(new Date(assessment.date), "yyyy-MM-dd") : "N/A" },
      { Field: "", Value: "" },
      { Field: "Total Students", Value: grades.length },
      { Field: "Average Score", Value: stats.average.toFixed(2) },
      { Field: "Highest Score", Value: stats.highest },
      { Field: "Lowest Score", Value: stats.lowest },
      { Field: "Passed", Value: stats.passed },
      { Field: "Failed", Value: stats.failed },
      { Field: "Pass Rate", Value: `${((stats.passed / grades.length) * 100).toFixed(1)}%` },
    ];

    const summarySheet = XLSX.utils.json_to_sheet(summaryData);
    XLSX.utils.book_append_sheet(workbook, summarySheet, "Summary");
  }

  // Generate file
  const timestamp = format(new Date(), "yyyy-MM-dd_HHmmss");
  const fileName = `${assessment.name.replace(/\s+/g, "_").toLowerCase()}_${timestamp}.xlsx`;
  XLSX.writeFile(workbook, fileName);
}

/**
 * Export student report card to Excel
 */
export function exportStudentReport(
  studentName: string,
  grades: unknown[],
  _stats?: Record<string, unknown>
) {
  const data = (grades as Array<{
    assessments?: {
      courses?: { name?: string; code?: string };
      name?: string;
      assessment_type?: string;
      total_marks?: number;
      terms?: { name?: string };
      date?: string;
    };
    score: number;
    grade?: string;
    remarks?: string;
  }>).map((grade) => ({
    "Course": grade.assessments?.courses?.name || "N/A",
    "Course Code": grade.assessments?.courses?.code || "N/A",
    "Assessment": grade.assessments?.name || "N/A",
    "Type": grade.assessments?.assessment_type || "N/A",
    "Score": grade.score,
    "Total Marks": grade.assessments?.total_marks || 0,
    "Percentage": ((grade.score / (grade.assessments?.total_marks || 1)) * 100).toFixed(2),
    "Grade": grade.grade || "",
    "Remarks": grade.remarks || "",
    "Term": grade.assessments?.terms?.name || "N/A",
    "Date": grade.assessments?.date
      ? format(new Date(grade.assessments.date), "yyyy-MM-dd")
      : "N/A",
  }));

  const fileName = `report_${studentName.replace(/\s+/g, "_").toLowerCase()}`;
  exportToExcel(data, fileName, "Report Card");
}
