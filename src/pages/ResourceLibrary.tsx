/**
 * Resource Library Page
 * Browse and manage shared resources across schools
 */

import { useState } from "react";
import AddIcon from "@mui/icons-material/Add";
import FolderOpenIcon from "@mui/icons-material/FolderOpen";
import SearchIcon from "@mui/icons-material/Search";
import { useSharedResources } from "@/hooks/useSharedResources";
import { SharedResourceCard } from "@/components/resources/SharedResourceCard";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export default function ResourceLibrary() {
  const [selectedType, setSelectedType] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const { resources, isLoading, logUsage } = useSharedResources(
    selectedType === "all" ? undefined : selectedType
  );

  const handleDownload = async (resource: { id: string; file_paths?: string[]; title?: string }) => {
    if (!resource.file_paths || resource.file_paths.length === 0) {
      toast.error("File path not available for this resource");
      return;
    }

    try {
      logUsage({
        resourceId: resource.id,
        action: 'download',
        metadata: { source: 'resource_library' },
      });

      // Download the first file (or all files if multiple)
      for (const filePath of resource.file_paths) {
        // Get signed URL for download
        const { data, error } = await supabase.storage
          .from("shared-resources")
          .createSignedUrl(filePath, 60); // 60 seconds expiry

        if (error) throw error;

        // Trigger download
        const link = document.createElement("a");
        link.href = data.signedUrl;
        link.download = filePath.split('/').pop() || resource.title || "resource";
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      }

      toast.success("Download started");
    } catch (error) {
      const { prodConsole } = await import("@/lib/production-logger");
      prodConsole.error("Error downloading resource:", error);
      toast.error("Failed to download resource");
    }
  };

  const handleView = async (resource: { id: string; file_paths?: string[] }) => {
    if (!resource.file_paths || resource.file_paths.length === 0) {
      toast.error("File path not available for this resource");
      return;
    }

    try {
      logUsage({
        resourceId: resource.id,
        action: 'view',
      });

      // View the first file
      const filePath = resource.file_paths[0];

      // Get signed URL for viewing
      const { data, error } = await supabase.storage
        .from("shared-resources")
        .createSignedUrl(filePath, 300); // 5 minutes expiry for viewing

      if (error) throw error;

      // Open in new tab for viewing
      window.open(data.signedUrl, "_blank");
    } catch (error) {
      const { prodConsole } = await import("@/lib/production-logger");
      prodConsole.error("Error viewing resource:", error);
      toast.error("Failed to open resource");
    }
  };

  const filteredResources = resources.filter(resource =>
    resource.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
    resource.description?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    resource.tags.some(tag => tag.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  return (
    <div className="container mx-auto px-6 sm:px-4 py-10 sm:py-8 max-w-7xl">
      <div className="mb-8 sm:mb-6">
        <div className="flex flex-col sm:flex-row items-start justify-between gap-5 sm:gap-4">
          <div className="flex-1">
            <h1 className="text-5xl sm:text-3xl font-bold">Resource Library</h1>
            <p className="text-xl sm:text-base text-muted-foreground mt-3 sm:mt-2">
              Access shared resources from across your organization
            </p>
          </div>
          <Button className="touch-manipulation min-h-[56px] sm:min-h-[44px] shrink-0">
            <AddIcon className="h-6 w-6 sm:h-4 sm:w-4 mr-3 sm:mr-2" />
            Share Resource
          </Button>
        </div>
      </div>

      <div className="flex flex-col md:flex-row gap-5 sm:gap-4 mb-8 sm:mb-6">
        <div className="relative flex-1">
          <SearchIcon className="absolute left-4 sm:left-3 top-1/2 transform -translate-y-1/2 h-6 w-6 sm:h-4 sm:w-4 text-muted-foreground" />
          <Input
            placeholder="Search resources..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-12 sm:pl-10 text-lg sm:text-base min-h-[56px] sm:min-h-[44px]"
          />
        </div>
        <Select value={selectedType} onValueChange={setSelectedType}>
          <SelectTrigger className="w-full md:w-[240px] sm:md:w-[200px] min-h-[56px] sm:min-h-[44px] text-lg sm:text-base">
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
        <div className="text-center py-16 sm:py-12 text-xl sm:text-base text-muted-foreground">
          Loading resources...
        </div>
      ) : filteredResources.length === 0 ? (
        <Card>
          <CardContent className="text-center py-16 sm:py-12">
            <FolderOpenIcon className="h-16 w-16 sm:h-12 sm:w-12 text-muted-foreground mx-auto mb-6 sm:mb-4" />
            <h3 className="text-2xl sm:text-lg font-semibold mb-3 sm:mb-2">No resources found</h3>
            <p className="text-lg sm:text-base text-muted-foreground">
              {searchQuery || selectedType !== "all"
                ? "Try adjusting your filters"
                : "Be the first to share a resource with your organization"}
            </p>
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="mb-6 sm:mb-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 sm:gap-2">
            <p className="text-lg sm:text-sm text-muted-foreground">
              {filteredResources.length} resources found
            </p>
            <div className="flex flex-wrap gap-3 sm:gap-2">
              <Badge variant="outline" className="text-base sm:text-sm">
                {resources.filter(r => r.resource_type === 'course_material').length} Materials
              </Badge>
              <Badge variant="outline" className="text-base sm:text-sm">
                {resources.filter(r => r.resource_type === 'assessment').length} Assessments
              </Badge>
              <Badge variant="outline" className="text-base sm:text-sm">
                {resources.filter(r => r.resource_type === 'lesson_plan').length} Lesson Plans
              </Badge>
            </div>
          </div>
          <div className="grid gap-6 sm:gap-4 md:grid-cols-2 lg:grid-cols-3">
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
