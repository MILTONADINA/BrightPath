import { useState } from "react";
import Box from "@mui/material/Box";
import CloseIcon from "@mui/icons-material/Close";
import FilterListIcon from "@mui/icons-material/FilterList";
import SearchIcon from "@mui/icons-material/Search";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { SearchFilters } from "@/types/common";

interface AdvancedSearchProps {
  onSearch: (query: string, filters: SearchFilters) => void;
  categories?: string[];
  placeholder?: string;
}

export function AdvancedSearch({
  onSearch,
  categories = ["All", "Students", "Staff", "Classes", "Grades", "Fees"],
  placeholder = "Search across all records...",
}: AdvancedSearchProps) {
  const [query, setQuery] = useState("");
  const [filters, setFilters] = useState<SearchFilters>({
    category: "All",
    status: "all",
    dateRange: "all",
  });
  const [isFiltersOpen, setIsFiltersOpen] = useState(false);

  const handleSearch = () => {
    onSearch(query, filters);
  };

  const handleClearFilters = () => {
    setFilters({
      category: "All",
      status: "all",
      dateRange: "all",
    });
    setQuery("");
  };

  const activeFiltersCount = Object.values(filters).filter(
    (v) => v !== "All" && v !== "all"
  ).length;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Advanced Search</CardTitle>
        <CardDescription>
          Search across all records with powerful filtering options
        </CardDescription>
      </CardHeader>
      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Box sx={{ position: 'relative', flex: 1 }}>
            <SearchIcon sx={{ position: 'absolute', left: '0.75rem', top: '0.75rem', height: '1rem', width: '1rem', color: 'text.secondary' }} />
            <Input
              placeholder={placeholder}
              sx={{ pl: 5 }}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSearch()}
            />
          </Box>
          <Button onClick={handleSearch}>
            <SearchIcon sx={{ height: '1rem', width: '1rem', mr: 1 }} />
            Search
          </Button>
        </Box>

        <Collapsible open={isFiltersOpen} onOpenChange={setIsFiltersOpen}>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <CollapsibleTrigger asChild>
              <Button variant="outline" size="sm">
                <FilterListIcon sx={{ height: '1rem', width: '1rem', mr: 1 }} />
                Filters
                {activeFiltersCount > 0 && (
                  <Badge variant="secondary" sx={{ ml: 1 }}>
                    {activeFiltersCount}
                  </Badge>
                )}
              </Button>
            </CollapsibleTrigger>
            {activeFiltersCount > 0 && (
              <Button
                variant="ghost"
                size="sm"
                onClick={handleClearFilters}
              >
                <CloseIcon sx={{ height: '1rem', width: '1rem', mr: 1 }} />
                Clear All
              </Button>
            )}
          </Box>

          <CollapsibleContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, mt: 2 }}>
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 2 }}>
              <Box sx={{ '& > * + *': { mt: 1 } }}>
                <Box component="label" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Category</Box>
                <Select
                  value={filters.category}
                  onValueChange={(value) =>
                    setFilters({ ...filters, category: value })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {categories.map((cat: string) => (
                      <SelectItem key={cat} value={cat}>
                        {cat}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Box>

              <Box sx={{ '& > * + *': { mt: 1 } }}>
                <Box component="label" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Status</Box>
                <Select
                  value={filters.status}
                  onValueChange={(value) =>
                    setFilters({ ...filters, status: value })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Status</SelectItem>
                    <SelectItem value="active">Active</SelectItem>
                    <SelectItem value="inactive">Inactive</SelectItem>
                    <SelectItem value="pending">Pending</SelectItem>
                  </SelectContent>
                </Select>
              </Box>

              <Box sx={{ '& > * + *': { mt: 1 } }}>
                <Box component="label" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Date Range</Box>
                <Select
                  value={filters.dateRange}
                  onValueChange={(value) =>
                    setFilters({ ...filters, dateRange: value })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Time</SelectItem>
                    <SelectItem value="today">Today</SelectItem>
                    <SelectItem value="week">This Week</SelectItem>
                    <SelectItem value="month">This Month</SelectItem>
                    <SelectItem value="year">This Year</SelectItem>
                  </SelectContent>
                </Select>
              </Box>
            </Box>

            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
              {Object.entries(filters).map(
                ([key, value]) =>
                  value !== "All" &&
                  value !== "all" && (
                    <Badge key={key} variant="secondary">
                      {key}: {String(value)}
                      <Box
                        component="button"
                        aria-label={`Remove ${key} filter`}
                        sx={{ ml: 1, '&:hover': { color: 'error.main' } }}
                        onClick={() =>
                          setFilters({
                            ...filters,
                            [key]: key === "category" ? "All" : "all",
                          })
                        }
                      >
                        <CloseIcon sx={{ height: '0.75rem', width: '0.75rem' }} />
                      </Box>
                    </Badge>
                  )
              )}
            </Box>
          </CollapsibleContent>
        </Collapsible>
      </CardContent>
    </Card>
  );
}
