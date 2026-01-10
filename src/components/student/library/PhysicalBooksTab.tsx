import { Card, CardContent } from "@/components/ui/card";
import { MenuBook as MenuBookIcon } from "@mui/icons-material";
import { LibraryFilters } from "./LibraryFilters";
import { BookCard } from "./BookCard";
import { BookWithDetails } from "./types";

interface PhysicalBooksTabProps {
  books: BookWithDetails[];
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  categoryFilter: string;
  setCategoryFilter: (category: string) => void;
  categories: string[];
  onBookClick: (book: BookWithDetails) => void;
}

export function PhysicalBooksTab({
  books,
  searchQuery,
  setSearchQuery,
  categoryFilter,
  setCategoryFilter,
  categories,
  onBookClick,
}: PhysicalBooksTabProps) {
  return (
    <div className="space-y-6">
      {/* Search and Filters */}
      <LibraryFilters
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        categoryFilter={categoryFilter}
        setCategoryFilter={setCategoryFilter}
        categories={categories}
        searchPlaceholder="Search by title, author, or ISBN..."
      />

      {/* Results */}
      <div className="text-sm text-muted-foreground">
        {books.length} {books.length === 1 ? "book" : "books"} found
      </div>

      {/* Book Grid */}
      {books.length > 0 ? (
        <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          {books.map((book) => (
            <BookCard key={book.id} book={book} onClick={onBookClick} />
          ))}
        </div>
      ) : (
        <Card>
          <CardContent className="py-12 text-center">
            <MenuBookIcon className="h-12 w-12 mx-auto mb-4 opacity-50" />
            <p className="text-muted-foreground">
              {searchQuery || categoryFilter !== "all"
                ? "No books match your search"
                : "No books available"}
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
