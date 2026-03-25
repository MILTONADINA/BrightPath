import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Description as DescriptionIcon,
  Videocam as VideocamIcon,
  InsertDriveFile as InsertDriveFileIcon,
  OpenInNew as OpenInNewIcon,
} from "@mui/icons-material";
import { BookWithDetails } from "./types";
import { Box } from "@mui/material";

interface DigitalResourceCardProps {
  resource: BookWithDetails;
  onOpen: (resource: BookWithDetails) => void;
}

export function DigitalResourceCard({
  resource,
  onOpen,
}: DigitalResourceCardProps) {
  const getResourceIcon = (resourceType?: string | null) => {
    switch (resourceType) {
      case "pdf":
      case "ebook":
        return <DescriptionIcon sx={{ height: 16, width: 16 }} />;
      case "video":
        return <VideocamIcon sx={{ height: 16, width: 16 }} />;
      default:
        return <InsertDriveFileIcon sx={{ height: 16, width: 16 }} />;
    }
  };

  return (
    <Card className="hover:shadow-md transition-shadow">
      <CardHeader>
        <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.5 }}>
          <Box className="bg-primary/10" sx={{ p: 1.5, borderRadius: 2 }}>
            {getResourceIcon(resource.resource_type)}
          </Box>
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <CardTitle className="line-clamp-2" sx={{ fontSize: '1rem' }}>
              {resource.title}
            </CardTitle>
            <CardDescription className="line-clamp-1">
              {resource.author ||
                resource.authors?.join(", ") ||
                "Unknown Author"}
            </CardDescription>
          </Box>
        </Box>
      </CardHeader>
      <CardContent>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Badge variant="outline">
            {resource.resource_type?.toUpperCase() || "DOCUMENT"}
          </Badge>
          <Button size="sm" onClick={() => onOpen(resource)}>
            <OpenInNewIcon sx={{ height: 16, width: 16, mr: 0.5 }} />
            Open
          </Button>
        </Box>
      </CardContent>
    </Card>
  );
}
