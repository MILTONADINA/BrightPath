/**
 * Shared Resource Card Component
 * Displays a shared resource with actions
 */

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import DownloadIcon from "@mui/icons-material/Download";
import ShareIcon from "@mui/icons-material/Share";
import StarIcon from "@mui/icons-material/Star";
import VisibilityIcon from "@mui/icons-material/Visibility";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SharedResource } from "@/hooks/useSharedResources";

interface SharedResourceCardProps {
  resource: SharedResource;
  onView?: (resource: SharedResource) => void;
  onDownload?: (resource: SharedResource) => void;
  onShare?: (resource: SharedResource) => void;
}

export function SharedResourceCard({ resource, onView, onDownload, onShare }: SharedResourceCardProps) {
  const getTypeColor = (type: string) => {
    const colors: Record<string, string> = {
      course_material: "default",
      assessment: "secondary",
      lesson_plan: "outline",
      policy: "destructive",
      template: "default",
    };
    return colors[type] || "default";
  };

  const getTypeLabel = (type: string) => {
    return type.split('_').map(word => 
      word.charAt(0).toUpperCase() + word.slice(1)
    ).join(' ');
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-start justify-between">
          <div className="flex-1">
            <CardTitle className="text-lg">{resource.title}</CardTitle>
            <CardDescription className="mt-1">
              {resource.description}
            </CardDescription>
          </div>
          <Badge variant={getTypeColor(resource.resource_type) as "default" | "secondary" | "destructive" | "outline"}>
            {getTypeLabel(resource.resource_type)}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {resource.tags.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {resource.tags.map((tag, idx) => (
              <Badge key={idx} variant="outline" className="text-xs">
                {tag}
              </Badge>
            ))}
          </div>
        )}

        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-1">
              <DownloadIcon className="h-4 w-4" />
              <span>{resource.download_count}</span>
            </div>
            <div className="flex items-center gap-1">
              <StarIcon className="h-4 w-4 fill-primary text-primary" />
              <span>{resource.rating_avg.toFixed(1)}</span>
            </div>
          </div>
          <span className="text-xs">v{resource.version}</span>
        </div>

        <div className="flex gap-2">
          {onView && (
            <Button variant="outline" size="sm" onClick={() => onView(resource)}>
              <VisibilityIcon className="h-4 w-4 mr-1" />
              View
            </Button>
          )}
          {onDownload && (
            <Button variant="default" size="sm" onClick={() => onDownload(resource)}>
              <DownloadIcon className="h-4 w-4 mr-1" />
              Download
            </Button>
          )}
          {onShare && (
            <Button variant="ghost" size="sm" onClick={() => onShare(resource)}>
              <ShareIcon className="h-4 w-4 mr-1" />
              Share
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
