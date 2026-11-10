import { CLIENT_ROW_EXPORT_ADMITTED } from "@/lib/release/clientRowExport";
import {
  getStudentImportContext,
  getClassSectionsForStudentImport,
  getClassesWithPrograms,
} from "@/lib/api/student-import";
import { useToast } from "@/hooks/useToast";

import { downloadWorkbook } from "@/lib/excel-utils";
import { downloadBlob } from "@/lib/utils/download";
import { prodConsole } from "@/lib/production-logger";
import { neutralizeSpreadsheetValue } from "@/lib/spreadsheet-safe";

export function useStudentImportTemplates() {
  const { toast } = useToast();

  const downloadTemplate = async (format: "csv" | "xlsx" = "csv") => {
    try {
      const data = [
        [
          "full_name", "email", "phone", "date_of_birth", "gender",
          "admission_number", "admission_date", "class_name",
          "guardian_name", "guardian_phone", "guardian_email",
          "guardian_relationship", "medical_info",
        ],
        [
          "John Doe", "john.doe@example.com", "+254700000001", "2005-03-15",
          "male", "STD001", "2024-01-10", "Form 1A", "Jane Doe",
          "+254700000002", "jane.doe@example.com", "mother", "No known allergies",
        ],
        [
          "Mary Smith", "mary.smith@example.com", "+254700000003", "2006-07-22",
          "female", "STD002", "2024-01-10", "Form 1A", "Robert Smith",
          "+254700000004", "robert.smith@example.com", "father", "Asthmatic",
        ],
      ];

      if (format === "xlsx") {
        const ExcelJS = await import("exceljs");
        const workbook = new ExcelJS.Workbook();
        const ws = workbook.addWorksheet("Students");

        ws.addRow(data[0]);
        data.slice(1).forEach(row => ws.addRow(row));

        for (let i = 2; i <= 100; i++) {
          ws.getCell(`E${i}`).dataValidation = {
            type: "list",
            allowBlank: false,
            formulae: ['"male,female,other"'],
            showErrorMessage: true,
            errorTitle: "Invalid Gender",
            error: "Please select: male, female, or other"
          };
        }

        for (let i = 2; i <= 100; i++) {
          ws.getCell(`L${i}`).dataValidation = {
            type: "list",
            allowBlank: true,
            formulae: ['"mother,father,guardian,grandmother,grandfather,aunt,uncle,other"'],
            showErrorMessage: true,
            errorTitle: "Invalid Relationship",
            error: "Please select a valid guardian relationship"
          };
        }

        try {
          const { profile } = await getStudentImportContext();
          const classes = await getClassSectionsForStudentImport(profile.tenant_id);

          if (classes && classes.length > 0) {
            const classNames = classes.map(c => c.name).join(",");
            if (classNames.length < 250) {
              for (let i = 2; i <= 100; i++) {
                ws.getCell(`H${i}`).dataValidation = {
                  type: "list",
                  allowBlank: true,
                  formulae: [`"${classNames}"`],
                  showErrorMessage: true,
                  errorTitle: "Invalid Class",
                  error: "Select from available classes or download reference list"
                };
              }
            }
          }
        } catch (error) {
          prodConsole.warn("Could not add class dropdown:", error);
        }

        await downloadWorkbook(workbook, "students_template.xlsx");
      } else {
        const csv = data.map((row) => row.join(",")).join("\n");
        const blob = new Blob([csv], { type: "text/csv" });
        downloadBlob(blob, "students_template.csv");
      }
    } catch (error: unknown) {
      toast({ title: "Download failed", description: error instanceof Error ? error.message : "Failed to download template", variant: "destructive" });
    }
  };

  const downloadReferenceData = async () => {
    if (!CLIENT_ROW_EXPORT_ADMITTED) return;
    try {
      const { profile } = await getStudentImportContext();
      const classes = await getClassesWithPrograms(profile.tenant_id);

      if (!classes || classes.length === 0) {
        toast({
          title: "No classes found",
          description: "Please create classes first before importing students",
          variant: "destructive",
        });
        return;
      }

      const csv = [
        ["class_name", "program"],
        ...classes.map((c) => [neutralizeSpreadsheetValue(c.name), neutralizeSpreadsheetValue(c.program?.name || "N/A")]),
      ]
        .map((row) => row.join(","))
        .join("\n");

      const blob = new Blob([csv], { type: "text/csv" });
      downloadBlob(blob, "available_classes.csv");

      toast({
        title: "Reference Data Downloaded",
        description: `Downloaded ${classes.length} available classes`,
      });
    } catch (error: unknown) {
      toast({
        title: "Error",
        description:
          error instanceof Error ? error.message : "Failed to download reference data",
        variant: "destructive",
      });
    }
  };

  return {
    downloadTemplate,
    downloadReferenceData,
  };
}
