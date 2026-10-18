import { tenantToday } from "@/lib/date/tenant-day";

/**
 * Lives beside the dialog rather than inside it: a module that exports both a
 * component and a plain function breaks React Fast Refresh for the whole file
 * (react-refresh/only-export-components), so the helper moved out.
 */
export function tenantInvoiceIssueDate(timezone: string, instant?: Date): string {
  // INV-TIME-001: invoices.issue_date is a calendar DATE, not an instant.
  return tenantToday(timezone, instant);
}
