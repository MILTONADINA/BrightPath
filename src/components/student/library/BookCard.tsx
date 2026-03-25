import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardFooter,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { MenuBook as MenuBookIcon } from "@mui/icons-material";
import { BookWithDetails } from "./types";
import { Box } from "@mui/material";

interface BookCardProps {
  book: BookWithDetails;
  onClick: (book: BookWithDetails) => void;
}

export function BookCard({ book, onClick }: BookCardProps) {
  return (
    <Card
      className="hover:shadow-md transition-shadow" sx={{ cursor: 'pointer' }}
      onClick={() => onClick(book)}
    >
      <CardHeader sx={{ pb: 1 }}>
        {book.cover_url ? (
          <Box className="aspect-[3/4]" sx={{ width: '100%', bgcolor: 'grey.100', borderRadius: 1, overflow: 'hidden', mb: 1.5 }}>
            <img
              src={book.cover_url}
              alt={book.title}
              sx={{ width: '100%', height: '100%', objectFit: 'cover' }}
            />
          </Box>
        ) : (
          <Box className="aspect-[3/4] bg-gradient-to-br from-primary/20 to-primary/5" sx={{ width: '100%', borderRadius: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', mb: 1.5 }}>
            <MenuBookIcon className="text-primary/40" sx={{ height: 48, width: 48 }} />
          </Box>
        )}
        <CardTitle className="line-clamp-2" sx={{ fontSize: '1rem' }}>{book.title}</CardTitle>
        <CardDescription className="line-clamp-1">
          {book.author || book.authors?.join(", ") || "Unknown Author"}
        </CardDescription>
      </CardHeader>
      <CardFooter sx={{ pt: 0 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
          {book.category && (
            <Badge variant="outline" sx={{ fontSize: '0.75rem' }}>
              {book.category}
            </Badge>
          )}
          <Badge variant={book.is_available ? "default" : "secondary"}>
            {book.is_available ? "Available" : "Unavailable"}
          </Badge>
        </Box>
      </CardFooter>
    </Card>
  );
}
