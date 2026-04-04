/**
 * Invoice status utilities
 */

export function getInvoiceStatusColor(status: string): "default" | "secondary" | "destructive" {
  switch (status) {
    case "paid":
      return "default";
    case "overdue":
      return "destructive";
    case "pending":
    case "cancelled":
    default:
      return "secondary";
  }
}
