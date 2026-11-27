import { downloadWorkbook } from "./csv-templates";

/**
 * Staff import template
 */
export async function downloadStaffTemplate() {
  const templateData = [
    {
      full_name: "John Smith",
      email: "john.smith@school.com",
      phone: "+254712345678",
      role: "teacher",
      department_name: "Mathematics",
      hire_date: "2024-01-15",
    },
    {
      full_name: "Jane Johnson",
      email: "jane.johnson@school.com",
      phone: "+254723456789",
      role: "hod",
      department_name: "Science",
      hire_date: "2023-09-01",
    },
    {
      full_name: "Michael Brown",
      email: "michael.brown@school.com",
      phone: "+254734567890",
      role: "principal",
      department_name: "",
      hire_date: "2020-06-01",
    },
  ];

  const ExcelJS = await import("exceljs");
  const workbook = new ExcelJS.Workbook();

  // Staff sheet
  const ws = workbook.addWorksheet("Staff");
  const headers = Object.keys(templateData[0]);
  ws.addRow(headers);
  templateData.forEach((row) => ws.addRow(Object.values(row)));

  // Instructions sheet
  const instructions = [
    {
      Field: "full_name",
      Required: "Yes",
      Description: "Staff member's full name",
    },
    {
      Field: "email",
      Required: "No",
      Description: "Email address (optional but recommended)",
    },
    {
      Field: "phone",
      Required: "No",
      Description: "Phone number with country code",
    },
    {
      Field: "role",
      Required: "Yes",
      Description: "teacher, admin, principal, hod, exam_officer, finance",
    },
    {
      Field: "department_name",
      Required: "No*",
      Description: "*Required for HOD role. Can be multiple (comma-separated)",
    },
    { Field: "hire_date", Required: "Yes", Description: "Format: YYYY-MM-DD" },
  ];
  const wsInstructions = workbook.addWorksheet("Instructions");
  wsInstructions.addRow(["Field", "Required", "Description"]);
  instructions.forEach((row) =>
    wsInstructions.addRow([row.Field, row.Required, row.Description]),
  );

  await downloadWorkbook(workbook, "Staff_Import_Template.xlsx");
}
