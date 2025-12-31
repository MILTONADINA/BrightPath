import { Button } from "@/components/ui/button";
import CloseIcon from "@mui/icons-material/Close";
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
import { cn } from "@/lib/utils";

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
    <div className="space-y-4 p-4 border rounded-lg bg-card">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold">Filters</h3>
        <Button variant="ghost" size="sm" onClick={onReset}>
          <CloseIcon className="h-4 w-4 mr-1" />
          Clear All
        </Button>
      </div>

      <div className="space-y-3">
        {/* Search */}
        <div className="space-y-2">
          <Label htmlFor="search">Search</Label>
          <Input
            id="search"
            placeholder="Search..."
            value={filters.searchTerm || ""}
            onChange={(e) => onFilterChange("searchTerm", e.target.value)}
          />
        </div>

        {/* Status Filter */}
        {statusOptions.length > 0 && (
          <div className="space-y-2">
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
          </div>
        )}

        {/* Date Range */}
        <div className="space-y-2">
          <Label>Date Range</Label>
          <div className="flex gap-2">
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  className={cn(
                    "flex-1 justify-start text-left font-normal",
                    !filters.dateRange?.start && "text-muted-foreground"
                  )}
                >
                  <CalendarIcon className="mr-2 h-4 w-4" />
                  {filters.dateRange?.start
                    ? format(filters.dateRange.start, "PPP")
                    : "Start date"}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0">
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
                  className={cn(
                    "flex-1 justify-start text-left font-normal",
                    !filters.dateRange?.end && "text-muted-foreground"
                  )}
                >
                  <CalendarIcon className="mr-2 h-4 w-4" />
                  {filters.dateRange?.end
                    ? format(filters.dateRange.end, "PPP")
                    : "End date"}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0">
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
          </div>
        </div>

        {/* Sort */}
        {sortOptions.length > 0 && (
          <div className="space-y-2">
            <Label htmlFor="sort">Sort By</Label>
            <div className="flex gap-2">
              <Select
                value={filters.sortBy || ""}
                onValueChange={(value) => onFilterChange("sortBy", value)}
              >
                <SelectTrigger id="sort" className="flex-1">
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
                <SelectTrigger className="w-[100px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="asc">Ascending</SelectItem>
                  <SelectItem value="desc">Descending</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
