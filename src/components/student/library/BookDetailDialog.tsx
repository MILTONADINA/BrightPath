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

interface BookDetailDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  book: BookWithDetails | null;
}

export function BookDetailDialog({ open, onOpenChange, book }: BookDetailDialogProps) {
  if (!book) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-xl">{book.title}</DialogTitle>
          <DialogDescription>
            {book.author || book.authors?.join(", ") || "Unknown Author"}
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-6 py-4 md:grid-cols-[200px_1fr]">
          <div>
            {book.cover_url ? (
              <div className="aspect-[3/4] w-full bg-muted rounded-lg overflow-hidden">
                <img
                  src={book.cover_url}
                  alt={book.title}
                  className="w-full h-full object-cover"
                />
              </div>
            ) : (
              <div className="aspect-[3/4] w-full bg-gradient-to-br from-primary/20 to-primary/5 rounded-lg flex items-center justify-center">
                <MenuBookIcon className="h-16 w-16 text-primary/40" />
              </div>
            )}
          </div>
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <Badge variant={book.is_available ? "default" : "secondary"}>
                {book.is_available
                  ? `${
                      book.available_copies || book.copies_available
                    } of ${
                      book.total_copies || book.copies_total
                    } available`
                  : "All copies borrowed"}
              </Badge>
            </div>

            {book.description && (
              <div>
                <h4 className="font-medium mb-1">Description</h4>
                <p className="text-sm text-muted-foreground">
                  {book.description}
                </p>
              </div>
            )}

            <div className="grid gap-2 text-sm">
              {book.publisher && (
                <div className="flex items-center gap-2">
                  <PersonIcon className="h-4 w-4 text-muted-foreground" />
                  <span className="text-muted-foreground">Publisher:</span>
                  <span>{book.publisher}</span>
                </div>
              )}
              {book.publication_year && (
                <div className="flex items-center gap-2">
                  <CalendarTodayIcon className="h-4 w-4 text-muted-foreground" />
                  <span className="text-muted-foreground">Year:</span>
                  <span>{book.publication_year}</span>
                </div>
              )}
              {book.isbn && (
                <div className="flex items-center gap-2">
                  <DescriptionIcon className="h-4 w-4 text-muted-foreground" />
                  <span className="text-muted-foreground">ISBN:</span>
                  <span>{book.isbn}</span>
                </div>
              )}
              {book.location && (
                <div className="flex items-center gap-2">
                  <PlaceIcon className="h-4 w-4 text-muted-foreground" />
                  <span className="text-muted-foreground">Location:</span>
                  <span>{book.location}</span>
                </div>
              )}
            </div>

            {book.category && (
              <div className="flex flex-wrap gap-2 pt-2">
                <Badge variant="outline">{book.category}</Badge>
              </div>
            )}

            <div className="pt-4 border-t">
              <p className="text-sm text-muted-foreground">
                <CheckCircleIcon className="h-4 w-4 inline mr-1" />
                Visit the library to borrow this book
              </p>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
