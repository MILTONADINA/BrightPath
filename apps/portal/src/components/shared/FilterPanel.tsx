import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import { Button } from "@/components/ui/button";
import CloseIcon from "@mui/icons-material/Close";
import CalendarIcon from "@mui/icons-material/CalendarToday";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { format } from "date-fns";

interface FilterPanelProps {
  filters: {
    searchTerm?: string;
    dateRange?: { start: Date | null; end: Date | null };
    status?: string[];
    sortBy?: string;
    sortOrder?: "asc" | "desc";
  };
  onFilterChange: (key: string, value: unknown) => void;
  onReset: () => void;
  statusOptions?: { value: string; label: string }[];
  sortOptions?: { value: string; label: string }[];
}

export function FilterPanel({
  filters,
  onFilterChange,
  onReset,
  statusOptions = [],
  sortOptions = [],
}: FilterPanelProps) {
  return (
    <Box sx={{ '& > * + *': { mt: 2 }, p: 2, border: 1, borderColor: 'divider', borderRadius: 2, bgcolor: 'background.paper' }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <Typography sx={{ fontWeight: 600 }}>Filters</Typography>
        <Button variant="ghost" size="sm" onClick={onReset}>
          <CloseIcon sx={{ height: '1rem', width: '1rem', mr: 0.5 }} />
          Clear All
        </Button>
      </Box>

      <Box sx={{ '& > * + *': { mt: 1.5 } }}>
        {/* Search */}
        <Box sx={{ '& > * + *': { mt: 1 } }}>
          <Label htmlFor="search">Search</Label>
          <Input
            id="search"
            placeholder="Search..."
            value={filters.searchTerm || ""}
            onChange={(e) => onFilterChange("searchTerm", e.target.value)}
          />
        </Box>

        {/* Status Filter */}
        {statusOptions.length > 0 && (
          <Box sx={{ '& > * + *': { mt: 1 } }}>
            <Label htmlFor="status">Status</Label>
            <Select
              value={filters.status?.[0] || "all"}
              onValueChange={(value) =>
                onFilterChange("status", value === "all" ? [] : [value])
              }
            >
              <SelectTrigger id="status">
                <SelectValue placeholder="All statuses" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All statuses</SelectItem>
                {statusOptions.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Box>
        )}

        {/* Date Range */}
        <Box sx={{ '& > * + *': { mt: 1 } }}>
          <Label>Date Range</Label>
          <Box sx={{ display: 'flex', gap: 1 }}>
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  sx={{ flex: 1, justifyContent: 'flex-start', textAlign: 'left', fontWeight: 'normal', color: !filters.dateRange?.start ? 'text.secondary' : 'text.primary' }}
                >
                  <CalendarIcon sx={{ mr: 1, height: '1rem', width: '1rem' }} />
                  {filters.dateRange?.start
                    ? format(filters.dateRange.start, "PPP")
                    : "Start date"}
                </Button>
              </PopoverTrigger>
              <PopoverContent sx={{ width: 'auto', p: 0 }}>
                <Calendar
                  mode="single"
                  selected={filters.dateRange?.start || undefined}
                  onSelect={(date) =>
                    onFilterChange("dateRange", {
                      ...filters.dateRange,
                      start: date,
                    })
                  }
                />
              </PopoverContent>
            </Popover>

            <Popover>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  sx={{ flex: 1, justifyContent: 'flex-start', textAlign: 'left', fontWeight: 'normal', color: !filters.dateRange?.end ? 'text.secondary' : 'text.primary' }}
                >
                  <CalendarIcon sx={{ mr: 1, height: '1rem', width: '1rem' }} />
                  {filters.dateRange?.end
                    ? format(filters.dateRange.end, "PPP")
                    : "End date"}
                </Button>
              </PopoverTrigger>
              <PopoverContent sx={{ width: 'auto', p: 0 }}>
                <Calendar
                  mode="single"
                  selected={filters.dateRange?.end || undefined}
                  onSelect={(date) =>
                    onFilterChange("dateRange", {
                      ...filters.dateRange,
                      end: date,
                    })
                  }
                />
              </PopoverContent>
            </Popover>
          </Box>
        </Box>

        {/* Sort */}
        {sortOptions.length > 0 && (
          <Box sx={{ '& > * + *': { mt: 1 } }}>
            <Label htmlFor="sort">Sort By</Label>
            <Box sx={{ display: 'flex', gap: 1 }}>
              <Select
                value={filters.sortBy || ""}
                onValueChange={(value) => onFilterChange("sortBy", value)}
              >
                <SelectTrigger id="sort" sx={{ flex: 1 }}>
                  <SelectValue placeholder="Sort by..." />
                </SelectTrigger>
                <SelectContent>
                  {sortOptions.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select
                value={filters.sortOrder || "asc"}
                onValueChange={(value: "asc" | "desc") =>
                  onFilterChange("sortOrder", value)
                }
              >
                <SelectTrigger sx={{ width: '100px' }}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="asc">Ascending</SelectItem>
                  <SelectItem value="desc">Descending</SelectItem>
                </SelectContent>
              </Select>
            </Box>
          </Box>
        )}
      </Box>
    </Box>
  );
}
