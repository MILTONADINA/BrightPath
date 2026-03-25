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
import { Box } from "@mui/material";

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
        <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
          <Box sx={{ flex: 1 }}>
            <CardTitle sx={{ fontSize: '1.125rem' }}>{resource.title}</CardTitle>
            <CardDescription sx={{ mt: 0.5 }}>
              {resource.description}
            </CardDescription>
          </Box>
          <Badge variant={getTypeColor(resource.resource_type) as "default" | "secondary" | "destructive" | "outline"}>
            {getTypeLabel(resource.resource_type)}
          </Badge>
        </Box>
      </CardHeader>
      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        {resource.tags.length > 0 && (
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
            {resource.tags.map((tag, idx) => (
              <Badge key={idx} variant="outline" sx={{ fontSize: '0.75rem' }}>
                {tag}
              </Badge>
            ))}
          </Box>
        )}

        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.875rem', color: 'text.secondary' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
              <DownloadIcon sx={{ height: 16, width: 16 }} />
              <span>{resource.download_count}</span>
            </Box>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
              <StarIcon className="fill-primary" sx={{ height: 16, width: 16, color: 'primary.main' }} />
              <span>{resource.rating_avg.toFixed(1)}</span>
            </Box>
          </Box>
          <Box component="span" sx={{ fontSize: '0.75rem' }}>v{resource.version}</Box>
        </Box>

        <Box sx={{ display: 'flex', gap: 1 }}>
          {onView && (
            <Button variant="outline" size="sm" onClick={() => onView(resource)}>
              <VisibilityIcon sx={{ height: 16, width: 16, mr: 0.5 }} />
              View
            </Button>
          )}
          {onDownload && (
            <Button variant="default" size="sm" onClick={() => onDownload(resource)}>
              <DownloadIcon sx={{ height: 16, width: 16, mr: 0.5 }} />
              Download
            </Button>
          )}
          {onShare && (
            <Button variant="ghost" size="sm" onClick={() => onShare(resource)}>
              <ShareIcon sx={{ height: 16, width: 16, mr: 0.5 }} />
              Share
            </Button>
          )}
        </Box>
      </CardContent>
    </Card>
  );
}
