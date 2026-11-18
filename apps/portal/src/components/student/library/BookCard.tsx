import { onActivate } from "@/lib/a11y/activate";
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
      sx={{ cursor: 'pointer', transition: 'box-shadow 150ms', '&:hover': { boxShadow: 3 } }}
      onClick={() => onClick(book)} role="button" tabIndex={0} onKeyDown={onActivate(() => { onClick(book) })}>
      <CardHeader sx={{ pb: 1 }}>
        {book.cover_url ? (
          <Box sx={{ width: '100%', aspectRatio: '3/4', bgcolor: 'grey.100', borderRadius: 1, overflow: 'hidden', mb: 1.5 }}>
            <Box component="img"
              src={book.cover_url}
              alt={book.title}
              sx={{ width: '100%', height: '100%', objectFit: 'cover' }}
            />
          </Box>
        ) : (
          <Box sx={{ width: '100%', aspectRatio: '3/4', background: 'linear-gradient(to bottom right, rgba(25,118,210,0.2), rgba(25,118,210,0.05))', borderRadius: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', mb: 1.5 }}>
            <MenuBookIcon sx={{ height: 48, width: 48, color: 'primary.light', opacity: 0.4 }} />
          </Box>
        )}
        <CardTitle sx={{ fontSize: '1rem', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{book.title}</CardTitle>
        <CardDescription sx={{ display: '-webkit-box', WebkitLineClamp: 1, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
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
