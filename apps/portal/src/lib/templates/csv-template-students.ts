import { downloadWorkbook } from "./csv-templates";

/**
 * Students import template
 */
export async function downloadStudentsTemplate() {
  const templateData = [
    {
      admission_number: "ADM-2025-001",
      full_name: "John Doe",
      email: "john.doe@example.com",
      phone: "+254712345678",
      date_of_birth: "2010-03-15",
      gender: "male",
      admission_date: "2025-01-15",
      guardian_name: "Jane Doe",
      guardian_phone: "+254723456789",
      guardian_email: "jane.doe@example.com",
      guardian_relationship: "mother",
      medical_info: "No known allergies",
    },
    {
      admission_number: "ADM-2025-002",
      full_name: "Sarah Smith",
      email: "",
      phone: "+254734567890",
      date_of_birth: "2009-07-22",
      gender: "female",
      admission_date: "2025-01-15",
      guardian_name: "Robert Smith",
      guardian_phone: "+254745678901",
      guardian_email: "robert.smith@example.com",
      guardian_relationship: "father",
      medical_info: "",
    },
  ];

  const ExcelJS = await import("exceljs");
  const workbook = new ExcelJS.Workbook();

  // Students sheet
  const ws = workbook.addWorksheet("Students");
  const headers = Object.keys(templateData[0]);
  ws.addRow(headers);
  templateData.forEach((row) => ws.addRow(Object.values(row)));

  // Instructions sheet
  const instructions = [
    {
      Field: "admission_number",
      Required: "Yes",
      Description: "Unique student ID (e.g., ADM-2025-001)",
    },
    { Field: "full_name", Required: "Yes", Description: "Student's full name" },
    {
      Field: "email",
      Required: "No",
      Description: "Student email (optional for younger students)",
    },
    { Field: "phone", Required: "No", Description: "Student phone number" },
    {
      Field: "date_of_birth",
      Required: "Yes",
      Description: "Format: YYYY-MM-DD",
    },
    { Field: "gender", Required: "Yes", Description: "male, female, or other" },
    {
      Field: "admission_date",
      Required: "Yes",
      Description: "Format: YYYY-MM-DD",
    },
    {
      Field: "guardian_name",
      Required: "Yes",
      Description: "Primary guardian full name",
    },
    {
      Field: "guardian_phone",
      Required: "Yes",
      Description: "Guardian phone number with country code",
    },
    {
      Field: "guardian_email",
      Required: "No",
      Description: "Guardian email address",
    },
    {
      Field: "guardian_relationship",
      Required: "Yes",
      Description: "mother, father, guardian, etc.",
    },
    {
      Field: "medical_info",
      Required: "No",
      Description: "Allergies, conditions, medications",
    },
  ];
  const wsInstructions = workbook.addWorksheet("Instructions");
  wsInstructions.addRow(["Field", "Required", "Description"]);
  instructions.forEach((row) =>
    wsInstructions.addRow([row.Field, row.Required, row.Description]),
  );

  await downloadWorkbook(workbook, "Students_Import_Template.xlsx");
}
