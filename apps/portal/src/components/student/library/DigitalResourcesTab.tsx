import { Card, CardContent } from "@/components/ui/card";
import { Description as DescriptionIcon } from "@mui/icons-material";
import { LibraryFilters } from "./LibraryFilters";
import { DigitalResourceCard } from "./DigitalResourceCard";
import { BookWithDetails } from "./types";
import { Box } from "@mui/material";

interface DigitalResourcesTabProps {
  resources: BookWithDetails[];
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  resourceTypeFilter: string;
  setResourceTypeFilter: (type: string) => void;
  onOpenResource: (resource: BookWithDetails) => void;
}

export function DigitalResourcesTab({
  resources,
  searchQuery,
  setSearchQuery,
  resourceTypeFilter,
  setResourceTypeFilter,
  onOpenResource,
}: DigitalResourcesTabProps) {
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      {/* Search and Filters */}
      <LibraryFilters
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        resourceTypeFilter={resourceTypeFilter}
        setResourceTypeFilter={setResourceTypeFilter}
        showResourceTypeFilter={true}
        searchPlaceholder="Search digital resources..."
      />

      {/* Digital Resources Grid */}
      {resources.length > 0 ? (
        <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { md: 'repeat(3, 1fr)' } }}>
          {resources.map((resource) => (
            <DigitalResourceCard
              key={resource.id}
              resource={resource}
              onOpen={onOpenResource}
            />
          ))}
        </Box>
      ) : (
        <Card>
          <CardContent sx={{ py: 6, textAlign: 'center' }}>
            <DescriptionIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.5 }} />
            <Box component="p" sx={{ color: 'text.secondary' }}>
              No digital resources available
            </Box>
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mt: 1 }}>
              Digital books, PDFs, and videos will appear here
            </Box>
          </CardContent>
        </Card>
      )}
    </Box>
  );
}
