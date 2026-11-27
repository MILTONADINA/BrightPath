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
import { Box } from "@mui/material";
import { toast } from "sonner";
import { sanitizeUrl } from "@/lib/security";

function openExternal(url: string | null | undefined) {
  const safe = url ? sanitizeUrl(url) : null;
  if (!safe) {
    toast.error("This resource link is invalid or unsafe and cannot be opened");
    return;
  }
  window.open(safe, "_blank", "noopener,noreferrer");
}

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
      <DialogContent sx={{ maxWidth: '4xl', maxHeight: '90vh' }}>
        <DialogHeader>
          <DialogTitle>{resource.title}</DialogTitle>
          <DialogDescription>
            {resource.resource_type?.toUpperCase()} Resource
          </DialogDescription>
        </DialogHeader>
        <Box sx={{ py: 2 }}>
          {resource.resource_type === "pdf" ||
          resource.resource_type === "ebook" ? (
            resource.resource_url ? (
              <Box component="iframe"
                src={resource.resource_url}
                sx={{ width: '100%', height: '60vh', border: 1, borderColor: 'divider', borderRadius: 2 }}
                title={resource.title}
              />
            ) : (
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '60vh', bgcolor: 'grey.100', borderRadius: 2 }}>
                <Box sx={{ textAlign: 'center' }}>
                  <DescriptionIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.5 }} />
                  <Box component="p" sx={{ color: 'text.secondary' }}>
                    PDF viewer placeholder
                  </Box>
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mt: 1 }}>
                    Resource URL not available
                  </Box>
                </Box>
              </Box>
            )
          ) : resource.resource_type === "video" ? (
            resource.resource_url ? (
              <Box component="video"
                src={resource.resource_url}
                controls
                aria-label={resource.title || "Video resource"}
                sx={{ width: '100%', borderRadius: 2 }}
              />
            ) : (
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '60vh', bgcolor: 'grey.100', borderRadius: 2 }}>
                <Box sx={{ textAlign: 'center' }}>
                  {/* Note: VideocamIcon is an SVG, not an img/video tag, so logic check needed */}
                  <VideocamIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.5 }} />
                  <Box component="p" sx={{ color: 'text.secondary' }}>
                    Video player placeholder
                  </Box>
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mt: 1 }}>
                    Resource URL not available
                  </Box>
                </Box>
              </Box>
            )
          ) : (
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '60vh', bgcolor: 'grey.100', borderRadius: 2 }}>
              <Box sx={{ textAlign: 'center' }}>
                <InsertDriveFileIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.5 }} />
                <Box component="p" sx={{ color: 'text.secondary' }}>Unknown resource type</Box>
                {resource.resource_url && (
                  <Button
                    sx={{ mt: 2 }}
                    onClick={() => openExternal(resource.resource_url)}
                  >
                    <OpenInNewIcon sx={{ height: 16, width: 16, mr: 1 }} />
                    Open in New Tab
                  </Button>
                )}
              </Box>
            </Box>
          )}
        </Box>
      </DialogContent>
    </Dialog>
  );
}
