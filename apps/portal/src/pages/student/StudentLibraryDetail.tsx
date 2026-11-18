/**
 * StudentLibraryDetail - Book detail dialog and resource viewer dialog
 */

import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import DescriptionIcon from "@mui/icons-material/Description";
import InsertDriveFileIcon from "@mui/icons-material/InsertDriveFile";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import PersonIcon from "@mui/icons-material/Person";
import PlaceIcon from "@mui/icons-material/Place";
import VideocamIcon from "@mui/icons-material/Videocam";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { sanitizeUrl } from "@/lib/security";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import Box from "@mui/material/Box";
import { alpha } from "@mui/material/styles";
import type { BookWithDetails } from "./hooks/useStudentLibrary";

// ─── Book Detail Dialog ──────────────────────────────────────────────────────

export interface BookDetailDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  book: BookWithDetails | null;
}

export function BookDetailDialog({
  open,
  onOpenChange,
  book,
}: BookDetailDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent sx={{ maxWidth: '2xl', maxHeight: '90vh', overflowY: 'auto' }}>
        {book && (
          <>
            <DialogHeader>
              <DialogTitle sx={{ fontSize: '1.25rem' }}>
                {book.title}
              </DialogTitle>
              <DialogDescription>
                {book.author ||
                  book.authors?.join(", ") ||
                  "Unknown Author"}
              </DialogDescription>
            </DialogHeader>
            <Box sx={{ display: 'grid', gap: 3, py: 2 }}>
              <div>
                {book.cover_url ? (
                  <Box sx={{ width: '100%', bgcolor: 'action.hover', borderRadius: '8px', overflow: 'hidden' }}>
                    <Box
                      component="img"
                      src={book.cover_url}
                      alt={book.title}
                      sx={{ width: '100%', height: '100%', objectFit: 'cover' }}
                    />
                  </Box>
                ) : (
                  <Box sx={{ width: '100%', borderRadius: '8px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <MenuBookIcon sx={{ fontSize: 64, color: (t) => alpha(t.palette.primary.main, 0.4) }} />
                  </Box>
                )}
              </div>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <Badge
                    variant={
                      book.is_available ? "default" : "secondary"
                    }
                  >
                    {book.is_available
                      ? `${
                          book.available_copies ||
                          book.copies_available
                        } of ${
                          book.total_copies ||
                          book.copies_total
                        } available`
                      : "All copies borrowed"}
                  </Badge>
                </Box>

                {book.description && (
                  <div>
                    <Box component="h4" sx={{ fontWeight: 500, mb: 0.5 }}>Description</Box>
                    <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                      {book.description}
                    </Box>
                  </div>
                )}

                <Box sx={{ display: 'grid', gap: 1, fontSize: '0.875rem' }}>
                  {book.publisher && (
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <PersonIcon sx={{ fontSize: 16, color: 'text.secondary' }} />
                      <Box component="span" sx={{ color: 'text.secondary' }}>
                        Publisher:
                      </Box>
                      <span>{book.publisher}</span>
                    </Box>
                  )}
                  {book.publication_year && (
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <CalendarTodayIcon sx={{ fontSize: 16, color: 'text.secondary' }} />
                      <Box component="span" sx={{ color: 'text.secondary' }}>Year:</Box>
                      <span>{book.publication_year}</span>
                    </Box>
                  )}
                  {book.isbn && (
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <DescriptionIcon sx={{ fontSize: 16, color: 'text.secondary' }} />
                      <Box component="span" sx={{ color: 'text.secondary' }}>ISBN:</Box>
                      <span>{book.isbn}</span>
                    </Box>
                  )}
                  {book.location && (
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <PlaceIcon sx={{ fontSize: 16, color: 'text.secondary' }} />
                      <Box component="span" sx={{ color: 'text.secondary' }}>Location:</Box>
                      <span>{book.location}</span>
                    </Box>
                  )}
                </Box>

                {book.category && (
                  <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, pt: 1 }}>
                    <Badge variant="outline">{book.category}</Badge>
                  </Box>
                )}

                <Box sx={{ pt: 2, borderTop: 1, borderColor: 'divider' }}>
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                    <CheckCircleIcon sx={{ fontSize: 16, display: 'inline', mr: 0.5 }} />
                    Visit the library to borrow this book
                  </Box>
                </Box>
              </Box>
            </Box>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

// ─── Resource Viewer Dialog ──────────────────────────────────────────────────

export interface ResourceViewerDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  resource: BookWithDetails | null;
}

export function ResourceViewerDialog({
  open,
  onOpenChange,
  resource,
}: ResourceViewerDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent sx={{ maxWidth: '4xl', maxHeight: '90vh' }}>
        {resource && (
          <>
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
                  <Box
                    component="iframe"
                    src={resource.resource_url}
                    sx={{ width: '100%', height: '60vh', border: 1, borderColor: 'divider', borderRadius: 2 }}
                    title={resource.title}
                  />
                ) : (
                  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '60vh', bgcolor: 'action.hover', borderRadius: '8px' }}>
                    <Box sx={{ textAlign: 'center' }}>
                      <DescriptionIcon sx={{ fontSize: 48, mx: 'auto', mb: 2, opacity: 0.5, display: 'block' }} />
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
                  <Box
                    component="video"
                    src={resource.resource_url}
                    controls
                    aria-label={resource.title || "Video resource"}
                    sx={{ width: '100%', borderRadius: 2 }}
                  />
                ) : (
                  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '60vh', bgcolor: 'action.hover', borderRadius: '8px' }}>
                    <Box sx={{ textAlign: 'center' }}>
                      <VideocamIcon sx={{ fontSize: 48, mx: 'auto', mb: 2, opacity: 0.5, display: 'block' }} />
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
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '60vh', bgcolor: 'action.hover', borderRadius: '8px' }}>
                  <Box sx={{ textAlign: 'center' }}>
                    <InsertDriveFileIcon sx={{ fontSize: 48, mx: 'auto', mb: 2, opacity: 0.5, display: 'block' }} />
                    <Box component="p" sx={{ color: 'text.secondary' }}>
                      Unknown resource type
                    </Box>
                    {resource.resource_url && (
                      <Button
                        sx={{ mt: 2 }}
                        onClick={() => {
                          const safe = resource.resource_url
                            ? sanitizeUrl(resource.resource_url)
                            : null;
                          if (!safe) {
                            toast.error(
                              "This resource link is invalid or unsafe and cannot be opened",
                            );
                            return;
                          }
                          window.open(safe, "_blank", "noopener,noreferrer");
                        }}
                      >
                        <OpenInNewIcon sx={{ fontSize: 16, mr: 1 }} />
                        Open in New Tab
                      </Button>
                    )}
                  </Box>
                </Box>
              )}
            </Box>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
