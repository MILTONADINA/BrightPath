import { Button } from "@/components/ui/button";
import CloseIcon from "@mui/icons-material/Close";
import SearchIcon from "@mui/icons-material/Search";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { useState } from "react";
import { FilterState } from "@/types/common";
import { Box } from "@mui/material";

interface InvoiceFiltersProps {
  onFilterChange: (filters: FilterState) => void;
}

export function InvoiceFilters({ onFilterChange }: InvoiceFiltersProps) {
  const [filters, setFilters] = useState({
    search: "",
    status: "all",
    dateRange: "all",
    amountMin: "",
    amountMax: "",
  });

  const handleFilterChange = (key: string, value: string) => {
    const newFilters = { ...filters, [key]: value };
    setFilters(newFilters);
    onFilterChange(newFilters);
  };

  const handleClearFilters = () => {
    const clearedFilters = {
      search: "",
      status: "all",
      dateRange: "all",
      amountMin: "",
      amountMax: "",
    };
    setFilters(clearedFilters);
    onFilterChange(clearedFilters);
  };

  const hasActiveFilters =
    filters.search ||
    filters.status !== "all" ||
    filters.dateRange !== "all" ||
    filters.amountMin ||
    filters.amountMax;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, p: 2, border: 1, borderColor: 'divider', borderRadius: 2, bgcolor: 'action.hover' }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <Box component="h4" sx={{ fontWeight: 500 }}>Filters</Box>
        {hasActiveFilters && (
          <Button
            variant="ghost"
            size="sm"
            onClick={handleClearFilters}
          >
            <CloseIcon sx={{ mr: 1, height: 16, width: 16 }} />
            Clear All
          </Button>
        )}
      </Box>

      <Box sx={{ display: 'grid', gridTemplateColumns: { md: 'repeat(4, 1fr)' }, gap: 2 }}>
        {/* Search */}
        <Box sx={{ gridColumn: 'span 2', display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label htmlFor="search">Search</Label>
          <Box sx={{ position: 'relative' }}>
            <SearchIcon sx={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', height: 16, width: 16, color: 'text.secondary' }} />
            <Input
              id="search"
              placeholder="Invoice number, customer..."
              value={filters.search}
              onChange={(e) => handleFilterChange("search", e.target.value)}
              sx={{ pl: 4.5 }}
            />
          </Box>
        </Box>

        {/* Status Filter */}
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label htmlFor="status">Status</Label>
          <Select
            value={filters.status}
            onValueChange={(value) => handleFilterChange("status", value)}
          >
            <SelectTrigger id="status">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Statuses</SelectItem>
              <SelectItem value="draft">Draft</SelectItem>
              <SelectItem value="pending">Pending</SelectItem>
              <SelectItem value="paid">Paid</SelectItem>
              <SelectItem value="overdue">Overdue</SelectItem>
              <SelectItem value="cancelled">Cancelled</SelectItem>
            </SelectContent>
          </Select>
        </Box>

        {/* Date Range Filter */}
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label htmlFor="date-range">Date Range</Label>
          <Select
            value={filters.dateRange}
            onValueChange={(value) => handleFilterChange("dateRange", value)}
          >
            <SelectTrigger id="date-range">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Time</SelectItem>
              <SelectItem value="today">Today</SelectItem>
              <SelectItem value="week">This Week</SelectItem>
              <SelectItem value="month">This Month</SelectItem>
              <SelectItem value="quarter">This Quarter</SelectItem>
              <SelectItem value="year">This Year</SelectItem>
            </SelectContent>
          </Select>
        </Box>

        {/* Amount Range */}
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label htmlFor="amount-min">Min Amount</Label>
          <Input
            id="amount-min"
            type="number"
            placeholder="0"
            value={filters.amountMin}
            onChange={(e) => handleFilterChange("amountMin", e.target.value)}
          />
        </Box>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label htmlFor="amount-max">Max Amount</Label>
          <Input
            id="amount-max"
            type="number"
            placeholder="No limit"
            value={filters.amountMax}
            onChange={(e) => handleFilterChange("amountMax", e.target.value)}
          />
        </Box>
      </Box>
    </Box>
  );
}
