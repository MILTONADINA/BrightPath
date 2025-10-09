/**
 * Resource Library Page
 * Browse and manage shared resources across schools
 */

import { useState } from "react";
import { useSharedResources } from "@/hooks/useSharedResources";
import { SharedResourceCard } from "@/components/resources/SharedResourceCard";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Search, FolderOpen, Plus } from "lucide-react";

export default function ResourceLibrary() {
  const [selectedType, setSelectedType] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const { resources, isLoading, logUsage } = useSharedResources(
    selectedType === "all" ? undefined : selectedType
  );

  const handleDownload = (resource: any) => {
    logUsage({
      resourceId: resource.id,
      action: 'download',
      metadata: { source: 'resource_library' },
    });
    // Actual download logic would go here
    console.log('Downloading resource:', resource.title);
  };

  const handleView = (resource: any) => {
    logUsage({
      resourceId: resource.id,
      action: 'view',
    });
    // View logic would go here
  };

  const filteredResources = resources.filter(resource =>
    resource.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
    resource.description?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    resource.tags.some(tag => tag.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  return (
    <div className="container mx-auto px-4 py-8 max-w-7xl">
      <div className="mb-6">
        <div className="flex items-start justify-between">
          <div>
            <h1 className="text-3xl font-bold">Resource Library</h1>
            <p className="text-muted-foreground mt-2">
              Access shared resources from across your organization
            </p>
          </div>
          <Button>
            <Plus className="h-4 w-4 mr-2" />
            Share Resource
          </Button>
        </div>
      </div>

      <div className="flex flex-col md:flex-row gap-4 mb-6">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search resources..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
          />
        </div>
        <Select value={selectedType} onValueChange={setSelectedType}>
          <SelectTrigger className="w-full md:w-[200px]">
            <SelectValue placeholder="Filter by type" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Types</SelectItem>
            <SelectItem value="course_material">Course Material</SelectItem>
            <SelectItem value="assessment">Assessment</SelectItem>
            <SelectItem value="lesson_plan">Lesson Plan</SelectItem>
            <SelectItem value="policy">Policy</SelectItem>
            <SelectItem value="template">Template</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {isLoading ? (
        <div className="text-center py-12 text-muted-foreground">
          Loading resources...
        </div>
      ) : filteredResources.length === 0 ? (
        <Card>
          <CardContent className="text-center py-12">
            <FolderOpen className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
            <h3 className="text-lg font-semibold mb-2">No resources found</h3>
            <p className="text-muted-foreground">
              {searchQuery || selectedType !== "all"
                ? "Try adjusting your filters"
                : "Be the first to share a resource with your organization"}
            </p>
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="mb-4 flex items-center justify-between">
            <p className="text-sm text-muted-foreground">
              {filteredResources.length} resources found
            </p>
            <div className="flex gap-2">
              <Badge variant="outline">
                {resources.filter(r => r.resource_type === 'course_material').length} Materials
              </Badge>
              <Badge variant="outline">
                {resources.filter(r => r.resource_type === 'assessment').length} Assessments
              </Badge>
              <Badge variant="outline">
                {resources.filter(r => r.resource_type === 'lesson_plan').length} Lesson Plans
              </Badge>
            </div>
          </div>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {filteredResources.map((resource) => (
              <SharedResourceCard
                key={resource.id}
                resource={resource}
                onView={handleView}
                onDownload={handleDownload}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
