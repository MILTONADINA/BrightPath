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

interface BookCardProps {
  book: BookWithDetails;
  onClick: (book: BookWithDetails) => void;
}

export function BookCard({ book, onClick }: BookCardProps) {
  return (
    <Card
      className="cursor-pointer hover:shadow-md transition-shadow"
      onClick={() => onClick(book)}
    >
      <CardHeader className="pb-2">
        {book.cover_url ? (
          <div className="aspect-[3/4] w-full bg-muted rounded-md overflow-hidden mb-3">
            <img
              src={book.cover_url}
              alt={book.title}
              className="w-full h-full object-cover"
            />
          </div>
        ) : (
          <div className="aspect-[3/4] w-full bg-gradient-to-br from-primary/20 to-primary/5 rounded-md flex items-center justify-center mb-3">
            <MenuBookIcon className="h-12 w-12 text-primary/40" />
          </div>
        )}
        <CardTitle className="text-base line-clamp-2">{book.title}</CardTitle>
        <CardDescription className="line-clamp-1">
          {book.author || book.authors?.join(", ") || "Unknown Author"}
        </CardDescription>
      </CardHeader>
      <CardFooter className="pt-0">
        <div className="flex items-center justify-between w-full">
          {book.category && (
            <Badge variant="outline" className="text-xs">
              {book.category}
            </Badge>
          )}
          <Badge variant={book.is_available ? "default" : "secondary"}>
            {book.is_available ? "Available" : "Unavailable"}
          </Badge>
        </div>
      </CardFooter>
    </Card>
  );
}
