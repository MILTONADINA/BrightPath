import { Card, CardContent } from "@/components/ui/card";
import { MenuBook as MenuBookIcon } from "@mui/icons-material";
import { LibraryFilters } from "./LibraryFilters";
import { BookCard } from "./BookCard";
import { BookWithDetails } from "./types";
import { Box } from "@mui/material";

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
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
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
      <Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
        {books.length} {books.length === 1 ? "book" : "books"} found
      </Box>

      {/* Book Grid */}
      {books.length > 0 ? (
        <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { lg: 'repeat(4, 1fr)' } }}>
          {books.map((book) => (
            <BookCard key={book.id} book={book} onClick={onBookClick} />
          ))}
        </Box>
      ) : (
        <Card>
          <CardContent sx={{ py: 6, textAlign: 'center' }}>
            <MenuBookIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.5 }} />
            <Box component="p" sx={{ color: 'text.secondary' }}>
              {searchQuery || categoryFilter !== "all"
                ? "No books match your search"
                : "No books available"}
            </Box>
          </CardContent>
        </Card>
      )}
    </Box>
  );
}
