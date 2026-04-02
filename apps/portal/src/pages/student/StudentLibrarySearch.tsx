/**
 * StudentLibrarySearch - Search and filter controls for the library
 */

import SearchIcon from "@mui/icons-material/Search";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import Box from "@mui/material/Box";

// ─── Physical Books Search ───────────────────────────────────────────────────

export interface PhysicalSearchProps {
  searchQuery: string;
  onSearchChange: (value: string) => void;
  categoryFilter: string;
  onCategoryChange: (value: string) => void;
  categories: string[];
}

export function PhysicalBooksSearch({
  searchQuery,
  onSearchChange,
  categoryFilter,
  onCategoryChange,
  categories,
}: PhysicalSearchProps) {
  return (
    <Card>
      <CardContent sx={{ pt: 3 }}>
        <Box sx={{ flexDirection: { md: 'row' } ,  display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box sx={{ position: 'relative', flex: 1 }}>
            <SearchIcon className="top-1/2 transform -translate-y-1/2" sx={{ position: 'absolute', left: 12, height: 16, width: 16, color: 'text.secondary' }} />
            <Input
              placeholder="Search by title, author, or ISBN..."
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              sx={{ pl: 5 }}
            />
          </Box>
          <Select
            value={categoryFilter}
            onValueChange={onCategoryChange}
          >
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
        </Box>
      </CardContent>
    </Card>
  );
}

// ─── Digital Resources Search ────────────────────────────────────────────────

export interface DigitalSearchProps {
  searchQuery: string;
  onSearchChange: (value: string) => void;
  resourceTypeFilter: string;
  onResourceTypeChange: (value: string) => void;
}

export function DigitalResourcesSearch({
  searchQuery,
  onSearchChange,
  resourceTypeFilter,
  onResourceTypeChange,
}: DigitalSearchProps) {
  return (
    <Card>
      <CardContent sx={{ pt: 3 }}>
        <Box sx={{ flexDirection: { md: 'row' } ,  display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box sx={{ position: 'relative', flex: 1 }}>
            <SearchIcon className="top-1/2 transform -translate-y-1/2" sx={{ position: 'absolute', left: 12, height: 16, width: 16, color: 'text.secondary' }} />
            <Input
              placeholder="Search digital resources..."
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              sx={{ pl: 5 }}
            />
          </Box>
          <Select
            value={resourceTypeFilter}
            onValueChange={onResourceTypeChange}
          >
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
        </Box>
      </CardContent>
    </Card>
  );
}
