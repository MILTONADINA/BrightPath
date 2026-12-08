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
import { ShareResourceDialog } from "@/components/resources/ShareResourceDialog";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/shared/ErrorState";
import { createSignedUrl } from "@/lib/api/storage";
import { toast } from "sonner";
import Box from "@mui/material/Box";
import { openSafeUrl } from '@/lib/safe-url';

export default function ResourceLibrary() {
  const [selectedType, setSelectedType] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [shareOpen, setShareOpen] = useState(false);
  const { resources, isLoading, error, refetch, logUsage } = useSharedResources(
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
        const signedUrl = await createSignedUrl("shared-resources", filePath, 60);

        // Trigger download
        const link = document.createElement("a");
        link.href = signedUrl;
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
      const signedUrl = await createSignedUrl("shared-resources", filePath, 300);

      // Open in new tab for viewing
      openSafeUrl(signedUrl);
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

  // INV-TRUTH-001: a failed shared-resource read is not an empty library or
  // zero resource-type counts.
  if (error) {
    return (
      <ErrorState
        error={error}
        title="Failed to load resources"
        message="Shared resources are unavailable. Please try again."
        retry={() => void refetch()}
      />
    );
  }

  return (
    <Box sx={{ maxWidth: '80rem', mx: 'auto', px: { xs: 3, sm: 2 }, py: { xs: 5, sm: 4 } }}>
      <Box sx={{ mb: { xs: 4, sm: 3 } }}>
        <Box sx={{ display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, alignItems: 'flex-start', justifyContent: 'space-between', gap: { xs: 2.5, sm: 2 } }}>
          <Box sx={{ flex: 1 }}>
            <Box component="h1" sx={{ fontSize: { sm: '1.875rem' }, fontWeight: 700 }}>Resource Library</Box>
            <Box component="p" sx={{ fontSize: { sm: '1rem' }, color: 'text.secondary', mt: { sm: 1 } }}>
              Access shared resources from across your organization
            </Box>
          </Box>
          <Button sx={{ minHeight: { sm: '44px' }, flexShrink: 0 }} onClick={() => setShareOpen(true)}>
            <AddIcon sx={{ height: { sm: 16 }, width: { sm: 16 }, mr: { sm: 1 } }} />
            Share Resource
          </Button>
        </Box>
      </Box>

      <Box sx={{ display: 'flex', flexDirection: { xs: 'column', md: 'row' }, gap: { xs: 2.5, sm: 2 }, mb: { xs: 4, sm: 3 } }}>
        <Box sx={{ position: 'relative', flex: 1 }}>
          <SearchIcon sx={{ position: 'absolute', left: { sm: 12 }, top: '50%', transform: 'translateY(-50%)', height: { sm: 16 }, width: { sm: 16 }, color: 'text.secondary' }} />
          <Input
            placeholder="Search resources..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            sx={{ pl: { sm: 5 }, fontSize: { sm: '1rem' }, minHeight: { sm: '44px' } }}
          />
        </Box>
        <Select value={selectedType} onValueChange={setSelectedType}>
          <SelectTrigger sx={{ width: { md: '240px' }, minHeight: { sm: '44px' }, fontSize: { sm: '1rem' } }}>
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
      </Box>

      {isLoading ? (
        <Box sx={{ textAlign: 'center', py: { xs: 8, sm: 6 }, fontSize: { xs: '1.25rem', sm: '1rem' }, color: 'text.secondary' }}>
          Loading resources...
        </Box>
      ) : filteredResources.length === 0 ? (
        <Card>
          <CardContent sx={{ textAlign: 'center', py: { sm: 6 } }}>
            <FolderOpenIcon sx={{ height: { sm: 48 }, width: { sm: 48 }, color: 'text.secondary', mx: 'auto', mb: { sm: 2 } }} />
            <Box component="h3" sx={{ fontSize: { sm: '1.125rem' }, fontWeight: 600, mb: { sm: 1 } }}>No resources found</Box>
            <Box component="p" sx={{ fontSize: { sm: '1rem' }, color: 'text.secondary' }}>
              {searchQuery || selectedType !== "all"
                ? "Try adjusting your filters"
                : "Be the first to share a resource with your organization"}
            </Box>
          </CardContent>
        </Card>
      ) : (
        <>
          <Box sx={{ mb: { xs: 3, sm: 2 }, display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, alignItems: { xs: 'flex-start', sm: 'center' }, justifyContent: 'space-between', gap: { xs: 2, sm: 1 } }}>
            <Box component="p" sx={{ fontSize: { sm: '0.875rem' }, color: 'text.secondary' }}>
              {filteredResources.length} resources found
            </Box>
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: { xs: 1.5, sm: 1 } }}>
              <Badge variant="outline" sx={{ fontSize: { sm: '0.875rem' } }}>
                {resources.filter(r => r.resource_type === 'course_material').length} Materials
              </Badge>
              <Badge variant="outline" sx={{ fontSize: { sm: '0.875rem' } }}>
                {resources.filter(r => r.resource_type === 'assessment').length} Assessments
              </Badge>
              <Badge variant="outline" sx={{ fontSize: { sm: '0.875rem' } }}>
                {resources.filter(r => r.resource_type === 'lesson_plan').length} Lesson Plans
              </Badge>
            </Box>
          </Box>
          <Box sx={{ display: 'grid', gap: { xs: 3, sm: 2 }, gridTemplateColumns: { lg: 'repeat(3, 1fr)' } }}>
            {filteredResources.map((resource) => (
              <SharedResourceCard
                key={resource.id}
                resource={resource}
                onView={(a0) => { void handleView(a0); /* handleView catches its own errors */ }}
                onDownload={(a0) => { void handleDownload(a0); /* handleDownload catches its own errors */ }}
              />
            ))}
          </Box>
        </>
      )}

      <ShareResourceDialog open={shareOpen} onOpenChange={setShareOpen} />
    </Box>
  );
}
