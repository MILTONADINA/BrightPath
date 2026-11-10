import { CLIENT_ROW_EXPORT_ADMITTED } from "@/lib/release/clientRowExport";
import { useToast } from "@/hooks/useToast";
import {
  getCourseImportContext,
  getProgramsForImport,
} from "@/lib/api/course-import";

import { downloadWorkbook } from "@/lib/excel-utils";
import { downloadBlob } from "@/lib/utils/download";
import { prodConsole } from "@/lib/production-logger";
import { neutralizeSpreadsheetValue } from "@/lib/spreadsheet-safe";

const TEMPLATE_DATA = [
  ["code", "name", "program", "credits", "description"],
  [
    "MATH101",
    "Introduction to Algebra",
    "Form 1",
    "4",
    "Basic algebraic concepts",
  ],
  [
    "PHYS101",
    "Physics Fundamentals",
    "Form 1",
    "4",
    "Introduction to physics principles",
  ],
  [
    "ENG101",
    "English Language",
    "Form 1",
    "4",
    "Grammar and composition fundamentals",
  ],
];

/**
 * Hook providing template download and reference data download functions
 * for the course import workflow.
 */
export function useCourseTemplates() {
  const { toast } = useToast();

  const downloadTemplate = async (format: "csv" | "xlsx" = "csv") => {
    try {
      if (format === "xlsx") {
        const ExcelJS = await import("exceljs");
        const workbook = new ExcelJS.Workbook();
        const ws = workbook.addWorksheet("Courses");

        ws.addRow(TEMPLATE_DATA[0]);
        TEMPLATE_DATA.slice(1).forEach(row => ws.addRow(row));

        try {
          const { profile } = await getCourseImportContext();

          const programs = await getProgramsForImport(profile.tenant_id);
          if (programs && programs.length > 0) {
            const programNames = programs.map(p => p.name).join(",");
            if (programNames.length < 250) {
              for (let i = 2; i <= 100; i++) {
                ws.getCell(`C${i}`).dataValidation = {
                  type: "list",
                  allowBlank: true,
                  formulae: [`"${programNames}"`],
                  showErrorMessage: true,
                  errorTitle: "Invalid Program",
                  error: "Select from available programs"
                };
              }
            }
          }

        } catch (error) {
          prodConsole.warn("Could not add dropdown:", error);
        }

        await downloadWorkbook(workbook, "courses_template.xlsx");
      } else {
        const csv = TEMPLATE_DATA.map((row) => row.join(",")).join("\n");
        const blob = new Blob([csv], { type: "text/csv" });
        downloadBlob(blob, "courses_template.csv");
      }
    } catch (error: unknown) {
      toast({ title: "Download failed", description: error instanceof Error ? error.message : "Failed to download template", variant: "destructive" });
    }
  };

  const downloadPrograms = async () => {
    if (!CLIENT_ROW_EXPORT_ADMITTED) return;
    try {
      const { profile } = await getCourseImportContext();
      const programs = await getProgramsForImport(profile.tenant_id);

      if (!programs || programs.length === 0) {
        toast({
          title: "No programs found",
          description: "Please create programs first",
          variant: "destructive",
        });
        return;
      }

      const csv = [
        ["program_name"],
        ...programs.map((p) => [neutralizeSpreadsheetValue(p.name)]),
      ]
        .map((row) => row.join(","))
        .join("\n");

      const blob = new Blob([csv], { type: "text/csv" });
      downloadBlob(blob, "available_programs.csv");

      toast({
        title: "Reference Data Downloaded",
        description: `Downloaded ${programs.length} programs`,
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

  return { downloadTemplate, downloadPrograms };
}
