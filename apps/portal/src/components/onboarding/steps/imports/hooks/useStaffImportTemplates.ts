/**
 * Staff import template download functions.
 * Generates CSV/XLSX templates and reference data downloads.
 */
import { getStaffImportContext, getDepartmentsForImport, getClassesForImport } from "@/lib/api/staff-import";
import { useToast } from "@/hooks/useToast";

import { exportAOAToExcel } from "@/lib/excel-utils";
import { downloadBlob } from "@/lib/utils/download";
import { prodConsole } from "@/lib/production-logger";
import { neutralizeSpreadsheetValue } from "@/lib/spreadsheet-safe";

const TEMPLATE_HEADERS = [
  "full_name", "email", "phone", "date_of_birth", "gender",
  "employee_number", "department", "specialization", "qualification",
  "hire_date", "roles", "class_teacher_for", "hod_for", "subjects_taught",
];

const SAMPLE_ROWS = [
  ["Alice Johnson", "alice.j@example.com", "+254700000005", "1985-05-12", "female", "EMP001", "Mathematics", "Mathematics Education", "Bachelor of Education", "2020-08-01", "teacher,class_teacher", "Form 1A", "", "MATH101,MATH102"],
  ["Bob Wilson", "bob.w@example.com", "+254700000006", "1978-11-30", "male", "EMP002", "Science", "Physics", "Master of Science", "2018-01-15", "teacher,hod", "", "Science", "PHYS101,PHYS102,CHEM101"],
];

export function useStaffImportTemplates() {
  const { toast } = useToast();

  const downloadTemplate = async (format: "csv" | "xlsx" = "csv") => {
    const data = [TEMPLATE_HEADERS, ...SAMPLE_ROWS];

    if (format === "xlsx") {
      const ExcelJS = await import("exceljs");
      const workbook = new ExcelJS.Workbook();
      const ws = workbook.addWorksheet("Staff");
      ws.addRow(data[0]);
      data.slice(1).forEach(row => ws.addRow(row));

      for (let i = 2; i <= 100; i++) {
        ws.getCell(`E${i}`).dataValidation = { type: "list", allowBlank: false, formulae: ['"male,female,other"'], showErrorMessage: true, errorTitle: "Invalid Gender", error: "Please select: male, female, or other" };
        ws.getCell(`K${i}`).dataValidation = { type: "list", allowBlank: true, formulae: ['"teacher,class_teacher,hod,dos,admin,principal"'], showErrorMessage: true, errorTitle: "Invalid Roles", error: "Enter comma-separated roles" };
      }

      try {
        const { profile } = await getStaffImportContext();
        const departments = await getDepartmentsForImport(profile.tenant_id);
        if (departments?.length > 0) {
          const deptNames = departments.map(d => d.name).join(",");
          if (deptNames.length < 250) {
            for (let i = 2; i <= 100; i++) {
              ws.getCell(`G${i}`).dataValidation = { type: "list", allowBlank: true, formulae: [`"${deptNames}"`], showErrorMessage: true, errorTitle: "Invalid Department", error: "Select from available departments" };
            }
          }
        }
      } catch (error) { prodConsole.warn("Could not add department dropdown:", error); }

      await exportAOAToExcel(data, "staff_template", "Staff");
    } else {
      const csv = data.map(row => row.join(",")).join("\n");
      downloadBlob(new Blob([csv], { type: "text/csv" }), "staff_template.csv");
    }
  };

  const downloadDepartments = async () => {
    try {
      const { profile } = await getStaffImportContext();
      const departments = await getDepartmentsForImport(profile.tenant_id);
      if (!departments?.length) { toast({ title: "No departments found", description: "Please create departments first", variant: "destructive" }); return; }
      const csv = [["department_name"], ...departments.map(d => [neutralizeSpreadsheetValue(d.name)])].map(row => row.join(",")).join("\n");
      downloadBlob(new Blob([csv], { type: "text/csv" }), "available_departments.csv");
      toast({ title: "Reference Data Downloaded", description: `Downloaded ${departments.length} departments` });
    } catch (error: unknown) { toast({ title: "Error", description: error instanceof Error ? error.message : "Failed to download", variant: "destructive" }); }
  };

  const downloadRolesList = async () => {
    const roles = [["role_code", "role_description", "notes"], ["teacher", "Teacher", "Can teach classes"], ["class_teacher", "Class Teacher", "Responsible for a class"], ["hod", "Head of Department", "Manages department"], ["dos", "Director of Studies", "Oversees academics"], ["admin", "School Administrator", "Admin staff"], ["principal", "Principal", "School principal"]];
    downloadBlob(new Blob([roles.map(row => row.join(",")).join("\n")], { type: "text/csv" }), "available_roles.csv");
    toast({ title: "Reference Data Downloaded", description: "Downloaded available staff roles" });
  };

  const downloadAvailableClasses = async () => {
    try {
      const { profile } = await getStaffImportContext();
      const classes = await getClassesForImport(profile.tenant_id);
      if (!classes?.length) { toast({ title: "No classes found", description: "Please create classes first", variant: "destructive" }); return; }
      const csv = [["class_name", "program"], ...classes.map(c => [neutralizeSpreadsheetValue(c.name), neutralizeSpreadsheetValue(c.program?.name || "N/A")])].map(row => row.join(",")).join("\n");
      downloadBlob(new Blob([csv], { type: "text/csv" }), "available_classes.csv");
      toast({ title: "Reference Data Downloaded", description: `Downloaded ${classes.length} classes` });
    } catch (error: unknown) { toast({ title: "Error", description: error instanceof Error ? error.message : "Failed to download", variant: "destructive" }); }
  };

  return { downloadTemplate, downloadDepartments, downloadRolesList, downloadAvailableClasses };
}
