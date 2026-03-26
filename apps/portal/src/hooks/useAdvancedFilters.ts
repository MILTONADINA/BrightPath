import { useState, useMemo } from "react";

export interface FilterConfig {
  searchTerm?: string;
  dateRange?: { start: Date | null; end: Date | null };
  status?: string[];
  sortBy?: string;
  sortOrder?: "asc" | "desc";
}

export function useAdvancedFilters<T>(
  data: T[] | undefined,
  searchFields: (keyof T)[],
  dateField?: keyof T
) {
  const [filters, setFilters] = useState<FilterConfig>({
    searchTerm: "",
    dateRange: { start: null, end: null },
    status: [],
    sortBy: "",
    sortOrder: "asc",
  });

  const filteredData = useMemo(() => {
    if (!data) return [];

    let result = [...data];

    // Search filter
    if (filters.searchTerm) {
      const term = filters.searchTerm.toLowerCase();
      result = result.filter(item =>
        searchFields.some(field => {
          const value = item[field];
          return value && String(value).toLowerCase().includes(term);
        })
      );
    }

    // Date range filter
    if (dateField && (filters.dateRange?.start || filters.dateRange?.end)) {
      result = result.filter(item => {
        const fieldValue = item[dateField];
        if (!fieldValue) return false;

        const itemDate = new Date(String(fieldValue));
        const start = filters.dateRange?.start;
        const end = filters.dateRange?.end;

        if (start && itemDate < start) return false;
        if (end && itemDate > end) return false;
        return true;
      });
    }

    // Status filter - only apply if data has status property
    if (filters.status && filters.status.length > 0) {
      result = result.filter(item => {
        // Type guard: check if item has status property
        if (typeof item === 'object' && item !== null && 'status' in item) {
          const status = (item as { status?: string | number }).status;
          return status && filters.status?.includes(String(status));
        }
        return false;
      });
    }

    // Sort
    if (filters.sortBy) {
      result.sort((a, b) => {
        const aVal = a[filters.sortBy as keyof T];
        const bVal = b[filters.sortBy as keyof T];

        if (aVal === bVal) return 0;

        const comparison = aVal > bVal ? 1 : -1;
        return filters.sortOrder === "asc" ? comparison : -comparison;
      });
    }

    return result;
  }, [data, filters, searchFields, dateField]);

  const updateFilter = (key: keyof FilterConfig, value: string | number | boolean | Date | null | string[]) => {
    setFilters((prev) => ({
      ...prev,
      [key]: value,
    }));
  };

  const resetFilters = () => {
    setFilters({
      searchTerm: "",
      dateRange: { start: null, end: null },
      status: [],
      sortBy: "",
      sortOrder: "asc",
    });
  };

  return {
    filters,
    filteredData,
    updateFilter,
    resetFilters,
  };
}
