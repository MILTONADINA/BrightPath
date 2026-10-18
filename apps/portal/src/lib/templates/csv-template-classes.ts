import { downloadWorkbook } from "./csv-templates";

/**
 * Classes & Sections template
 */
export async function downloadClassesTemplate() {
  const templateData = [
    {
      program_name: "Form 1",
      section_name: "Form 1 East",
      capacity: "40",
      academic_year: "2025",
    },
    {
      program_name: "Form 2",
      section_name: "Form 2 North",
      capacity: "38",
      academic_year: "2025",
    },
    {
      program_name: "Grade 10",
      section_name: "Grade 10A",
      capacity: "35",
      academic_year: "2025",
    },
  ];

  const ExcelJS = await import("exceljs");
  const workbook = new ExcelJS.Workbook();

  // Classes sheet
  const ws = workbook.addWorksheet("Classes");
  const headers = Object.keys(templateData[0]);
  ws.addRow(headers);
  templateData.forEach((row) => ws.addRow(Object.values(row)));

  // Instructions sheet
  const instructions = [
    {
      Field: "program_name",
      Required: "Yes",
      Description: "Program/grade level (e.g., Form 1, Grade 10)",
    },
    {
      Field: "section_name",
      Required: "Yes",
      Description: "Section name (e.g., Form 1 East, Grade 10A)",
    },
    {
      Field: "capacity",
      Required: "No",
      Description: "Maximum number of students",
    },
    {
      Field: "academic_year",
      Required: "No",
      Description: "Year (defaults to current year)",
    },
  ];
  const wsInstructions = workbook.addWorksheet("Instructions");
  wsInstructions.addRow(["Field", "Required", "Description"]);
  instructions.forEach((row) =>
    wsInstructions.addRow([row.Field, row.Required, row.Description]),
  );

  await downloadWorkbook(workbook, "Classes_Import_Template.xlsx");
}
