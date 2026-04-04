/**
 * CSV Template Generators
 * Provides downloadable templates for bulk imports
 */

import type ExcelJS from "exceljs";

export interface TemplateField {
  name: string;
  example: string;
  description?: string;
}

async function downloadWorkbook(workbook: ExcelJS.Workbook, filename: string) {
  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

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
    wsInstructions.addRow([row.Field, row.Required, row.Description])
  );

  await downloadWorkbook(workbook, "Students_Import_Template.xlsx");
}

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
    wsInstructions.addRow([row.Field, row.Required, row.Description])
  );

  await downloadWorkbook(workbook, "Staff_Import_Template.xlsx");
}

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
    wsInstructions.addRow([row.Field, row.Required, row.Description])
  );

  await downloadWorkbook(workbook, "Classes_Import_Template.xlsx");
}

/**
 * Fee structures template
 */
export async function downloadFeesTemplate() {
  const templateData = [
    {
      fee_name: "Tuition Fee",
      amount: "50000",
      category: "tuition",
      billing_frequency: "term",
      description: "Regular tuition fees",
    },
    {
      fee_name: "Transport Fee",
      amount: "15000",
      category: "transport",
      billing_frequency: "term",
      description: "School bus service",
    },
    {
      fee_name: "Lunch Program",
      amount: "8000",
      category: "meals",
      billing_frequency: "term",
      description: "Daily lunch service",
    },
  ];

  const ExcelJS = await import("exceljs");
  const workbook = new ExcelJS.Workbook();

  // Fee Structures sheet
  const ws = workbook.addWorksheet("Fee Structures");
  const headers = Object.keys(templateData[0]);
  ws.addRow(headers);
  templateData.forEach((row) => ws.addRow(Object.values(row)));

  // Instructions sheet
  const instructions = [
    {
      Field: "fee_name",
      Required: "Yes",
      Description: "Name of the fee (e.g., Tuition Fee)",
    },
    {
      Field: "amount",
      Required: "Yes",
      Description: "Amount in local currency",
    },
    {
      Field: "category",
      Required: "Yes",
      Description: "tuition, transport, meals, activities, other",
    },
    {
      Field: "billing_frequency",
      Required: "Yes",
      Description: "term, month, year, one_time",
    },
    {
      Field: "description",
      Required: "No",
      Description: "Additional details about this fee",
    },
  ];
  const wsInstructions = workbook.addWorksheet("Instructions");
  wsInstructions.addRow(["Field", "Required", "Description"]);
  instructions.forEach((row) =>
    wsInstructions.addRow([row.Field, row.Required, row.Description])
  );

  await downloadWorkbook(workbook, "Fee_Structures_Template.xlsx");
}
