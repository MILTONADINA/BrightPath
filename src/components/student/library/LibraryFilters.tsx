import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Card, CardContent } from "@/components/ui/card";
import { Search as SearchIcon } from "@mui/icons-material";
import { Box } from "@mui/material";

interface LibraryFiltersProps {
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  categoryFilter?: string;
  setCategoryFilter?: (category: string) => void;
  categories?: string[];
  resourceTypeFilter?: string;
  setResourceTypeFilter?: (type: string) => void;
  showResourceTypeFilter?: boolean;
  searchPlaceholder?: string;
}

export function LibraryFilters({
  searchQuery,
  setSearchQuery,
  categoryFilter,
  setCategoryFilter,
  categories = [],
  resourceTypeFilter,
  setResourceTypeFilter,
  showResourceTypeFilter = false,
  searchPlaceholder = "Search...",
}: LibraryFiltersProps) {
  return (
    <Card>
      <CardContent sx={{ pt: 3 }}>
        <Box sx={{ display: 'flex', flexDirection: { md: 'row' }, gap: 2 }}>
          <Box sx={{ position: 'relative', flex: 1 }}>
            <SearchIcon className="top-1/2 transform -translate-y-1/2" sx={{ position: 'absolute', left: 12, height: 16, width: 16, color: 'text.secondary' }} />
            <Input
              placeholder={searchPlaceholder}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              sx={{ pl: 5 }}
            />
          </Box>
          
          {categoryFilter !== undefined && setCategoryFilter && (
            <Select value={categoryFilter} onValueChange={setCategoryFilter}>
              <SelectTrigger sx={{ width: { md: '200px' } }}>
                <SelectValue placeholder="Category" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Categories</SelectItem>
                {categories.map((cat) => (
                  <SelectItem key={cat} value={cat || ""}>
                    {cat}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}

          {showResourceTypeFilter && resourceTypeFilter !== undefined && setResourceTypeFilter && (
            <Select value={resourceTypeFilter} onValueChange={setResourceTypeFilter}>
              <SelectTrigger sx={{ width: { md: '200px' } }}>
                <SelectValue placeholder="Type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Types</SelectItem>
                <SelectItem value="pdf">PDF Documents</SelectItem>
                <SelectItem value="ebook">E-Books</SelectItem>
                <SelectItem value="video">Videos</SelectItem>
              </SelectContent>
            </Select>
          )}
        </Box>
      </CardContent>
    </Card>
  );
}
