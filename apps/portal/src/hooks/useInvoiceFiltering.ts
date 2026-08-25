import { useMemo } from "react";
import { startOfDay, startOfWeek, startOfMonth, startOfQuarter, startOfYear, isAfter } from "date-fns";
import { compareExactMoney } from "@/lib/exact-money";

interface InvoiceData {
  invoice_number?: string;
  tenant_name?: string;
  notes?: string;
  status: string;
  created_at: string;
  total_amount: string;
}

interface FilterOptions {
  search?: string;
  status?: string;
  dateRange?: string;
  amountMin?: string;
  amountMax?: string;
}

export function useInvoiceFiltering(invoices: InvoiceData[], filters: FilterOptions) {
  return useMemo(() => {
    if (!invoices) return [];

    return invoices.filter((invoice) => {
      // Search filter
      if (filters.search) {
        const searchLower = filters.search.toLowerCase();
        const matchesSearch =
          invoice.invoice_number?.toLowerCase().includes(searchLower) ||
          invoice.tenant_name?.toLowerCase().includes(searchLower) ||
          invoice.notes?.toLowerCase().includes(searchLower);

        if (!matchesSearch) return false;
      }

      // Status filter
      if (filters.status && filters.status !== "all") {
        if (invoice.status !== filters.status) return false;
      }

      // Date range filter
      if (filters.dateRange && filters.dateRange !== "all") {
        const invoiceDate = new Date(invoice.created_at);
        let rangeStart: Date;

        switch (filters.dateRange) {
          case "today":
            rangeStart = startOfDay(new Date());
            break;
          case "week":
            rangeStart = startOfWeek(new Date());
            break;
          case "month":
            rangeStart = startOfMonth(new Date());
            break;
          case "quarter":
            rangeStart = startOfQuarter(new Date());
            break;
          case "year":
            rangeStart = startOfYear(new Date());
            break;
          default:
            rangeStart = new Date(0);
        }

        if (!isAfter(invoiceDate, rangeStart)) return false;
      }

      // Amount range filter
      if (filters.amountMin) {
        if (compareExactMoney(invoice.total_amount, filters.amountMin) === -1) return false;
      }

      if (filters.amountMax) {
        if (compareExactMoney(invoice.total_amount, filters.amountMax) === 1) return false;
      }

      return true;
    });
  }, [invoices, filters]);
}
