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
        return <DescriptionIcon className="h-4 w-4" />;
      case "video":
        return <VideocamIcon className="h-4 w-4" />;
      default:
        return <InsertDriveFileIcon className="h-4 w-4" />;
    }
  };

  return (
    <Card className="hover:shadow-md transition-shadow">
      <CardHeader>
        <div className="flex items-start gap-3">
          <div className="p-3 bg-primary/10 rounded-lg">
            {getResourceIcon(resource.resource_type)}
          </div>
          <div className="flex-1 min-w-0">
            <CardTitle className="text-base line-clamp-2">
              {resource.title}
            </CardTitle>
            <CardDescription className="line-clamp-1">
              {resource.author ||
                resource.authors?.join(", ") ||
                "Unknown Author"}
            </CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <div className="flex items-center justify-between">
          <Badge variant="outline">
            {resource.resource_type?.toUpperCase() || "DOCUMENT"}
          </Badge>
          <Button size="sm" onClick={() => onOpen(resource)}>
            <OpenInNewIcon className="h-4 w-4 mr-1" />
            Open
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
