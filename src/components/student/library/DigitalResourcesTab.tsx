import { Card, CardContent } from "@/components/ui/card";
import { Description as DescriptionIcon } from "@mui/icons-material";
import { LibraryFilters } from "./LibraryFilters";
import { DigitalResourceCard } from "./DigitalResourceCard";
import { BookWithDetails } from "./types";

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
    <div className="space-y-6">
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
        <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3">
          {resources.map((resource) => (
            <DigitalResourceCard
              key={resource.id}
              resource={resource}
              onOpen={onOpenResource}
            />
          ))}
        </div>
      ) : (
        <Card>
          <CardContent className="py-12 text-center">
            <DescriptionIcon className="h-12 w-12 mx-auto mb-4 opacity-50" />
            <p className="text-muted-foreground">
              No digital resources available
            </p>
            <p className="text-sm text-muted-foreground mt-2">
              Digital books, PDFs, and videos will appear here
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
