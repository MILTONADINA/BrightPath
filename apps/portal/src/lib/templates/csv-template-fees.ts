import { downloadWorkbook } from "./csv-templates";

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
    wsInstructions.addRow([row.Field, row.Required, row.Description]),
  );

  await downloadWorkbook(workbook, "Fee_Structures_Template.xlsx");
}
