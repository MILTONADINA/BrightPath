import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import {
  MenuBook as MenuBookIcon,
  Person as PersonIcon,
  CalendarToday as CalendarTodayIcon,
  Description as DescriptionIcon,
  Place as PlaceIcon,
  CheckCircle as CheckCircleIcon,
} from "@mui/icons-material";
import { BookWithDetails } from "./types";
import { Box } from "@mui/material";

interface BookDetailDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  book: BookWithDetails | null;
}

export function BookDetailDialog({ open, onOpenChange, book }: BookDetailDialogProps) {
  if (!book) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent sx={{ maxWidth: '2xl', maxHeight: '90vh', overflowY: 'auto' }}>
        <DialogHeader>
          <DialogTitle sx={{ fontSize: '1.25rem' }}>{book.title}</DialogTitle>
          <DialogDescription>
            {book.author || book.authors?.join(", ") || "Unknown Author"}
          </DialogDescription>
        </DialogHeader>
        <Box sx={{ display: 'grid', gridTemplateColumns: { md: '200px 1fr' }, gap: 3, py: 2 }}>
          <div>
            {book.cover_url ? (
              <Box sx={{ width: '100%', aspectRatio: '3/4', bgcolor: 'grey.100', borderRadius: 2, overflow: 'hidden' }}>
                <Box component="img"
                  src={book.cover_url}
                  alt={book.title}
                  sx={{ width: '100%', height: '100%', objectFit: 'cover' }}
                />
              </Box>
            ) : (
              <Box sx={{ width: '100%', aspectRatio: '3/4', background: 'linear-gradient(to bottom right, rgba(25,118,210,0.2), rgba(25,118,210,0.05))', borderRadius: 2, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <MenuBookIcon sx={{ height: 64, width: 64, color: 'primary.light', opacity: 0.4 }} />
              </Box>
            )}
          </div>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <Badge variant={book.is_available ? "default" : "secondary"}>
                {book.is_available
                  ? `${
                      book.available_copies || book.copies_available
                    } of ${
                      book.total_copies || book.copies_total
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
                  <PersonIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
                  <Box component="span" sx={{ color: 'text.secondary' }}>Publisher:</Box>
                  <span>{book.publisher}</span>
                </Box>
              )}
              {book.publication_year && (
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <CalendarTodayIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
                  <Box component="span" sx={{ color: 'text.secondary' }}>Year:</Box>
                  <span>{book.publication_year}</span>
                </Box>
              )}
              {book.isbn && (
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <DescriptionIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
                  <Box component="span" sx={{ color: 'text.secondary' }}>ISBN:</Box>
                  <span>{book.isbn}</span>
                </Box>
              )}
              {book.location && (
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <PlaceIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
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
                <CheckCircleIcon sx={{ height: 16, width: 16, display: 'inline', mr: 0.5 }} />
                Visit the library to borrow this book
              </Box>
            </Box>
          </Box>
        </Box>
      </DialogContent>
    </Dialog>
  );
}
