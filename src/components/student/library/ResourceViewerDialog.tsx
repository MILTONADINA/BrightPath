import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  Description as DescriptionIcon,
  Videocam as VideocamIcon,
  InsertDriveFile as InsertDriveFileIcon,
  OpenInNew as OpenInNewIcon,
} from "@mui/icons-material";
import { BookWithDetails } from "./types";

interface ResourceViewerDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  resource: BookWithDetails | null;
}

export function ResourceViewerDialog({
  open,
  onOpenChange,
  resource,
}: ResourceViewerDialogProps) {
  if (!resource) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[90vh]">
        <DialogHeader>
          <DialogTitle>{resource.title}</DialogTitle>
          <DialogDescription>
            {resource.resource_type?.toUpperCase()} Resource
          </DialogDescription>
        </DialogHeader>
        <div className="py-4">
          {resource.resource_type === "pdf" ||
          resource.resource_type === "ebook" ? (
            resource.resource_url ? (
              <iframe
                src={resource.resource_url}
                className="w-full h-[60vh] border rounded-lg"
                title={resource.title}
              />
            ) : (
              <div className="flex items-center justify-center h-[60vh] bg-muted rounded-lg">
                <div className="text-center">
                  <DescriptionIcon className="h-12 w-12 mx-auto mb-4 opacity-50" />
                  <p className="text-muted-foreground">
                    PDF viewer placeholder
                  </p>
                  <p className="text-sm text-muted-foreground mt-2">
                    Resource URL not available
                  </p>
                </div>
              </div>
            )
          ) : resource.resource_type === "video" ? (
            resource.resource_url ? (
              <video
                src={resource.resource_url}
                controls
                aria-label={resource.title || "Video resource"}
                className="w-full rounded-lg"
              />
            ) : (
              <div className="flex items-center justify-center h-[60vh] bg-muted rounded-lg">
                <div className="text-center">
                  {/* Note: VideocamIcon is an SVG, not an img/video tag, so logic check needed */}
                  <VideocamIcon className="h-12 w-12 mx-auto mb-4 opacity-50" />
                  <p className="text-muted-foreground">
                    Video player placeholder
                  </p>
                  <p className="text-sm text-muted-foreground mt-2">
                    Resource URL not available
                  </p>
                </div>
              </div>
            )
          ) : (
            <div className="flex items-center justify-center h-[60vh] bg-muted rounded-lg">
              <div className="text-center">
                <InsertDriveFileIcon className="h-12 w-12 mx-auto mb-4 opacity-50" />
                <p className="text-muted-foreground">Unknown resource type</p>
                {resource.resource_url && (
                  <Button
                    className="mt-4"
                    onClick={() =>
                      window.open(resource.resource_url!, "_blank")
                    }
                  >
                    <OpenInNewIcon className="h-4 w-4 mr-2" />
                    Open in New Tab
                  </Button>
                )}
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
