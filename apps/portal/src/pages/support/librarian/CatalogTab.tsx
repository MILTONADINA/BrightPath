/**
 * Librarian Dashboard - Catalog Tab
 */

import MenuBookIcon from "@mui/icons-material/MenuBook";
import SearchIcon from "@mui/icons-material/Search";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { LibraryBook } from "@/hooks/queries/useLibrary";
import Box from "@mui/material/Box";

interface CatalogTabProps {
  catalog: LibraryBook[] | undefined;
  catalogLoading: boolean;
  searchTerm: string;
  onSearchTermChange: (term: string) => void;
  onIssueBook: (book: LibraryBook) => void;
}

export function CatalogTab({ catalog, catalogLoading, searchTerm, onSearchTermChange, onIssueBook }: CatalogTabProps) {
  return (
    <Card>
      <CardHeader>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <MenuBookIcon sx={{ height: 20, width: 20 }} />
              Book Catalog
            </CardTitle>
            <CardDescription>Search and manage library collection</CardDescription>
          </div>
          <Box sx={{ position: 'relative' }}>
            <SearchIcon className="top-2.5" sx={{ position: 'absolute', left: 8, height: 16, width: 16, color: 'text.secondary' }} />
            <Input
              placeholder="Search by title, author, ISBN..."
              value={searchTerm}
              onChange={(e) => onSearchTermChange(e.target.value)}
              sx={{ pl: 4, width: 320 }}
            />
          </Box>
        </Box>
      </CardHeader>
      <CardContent>
        {catalogLoading ? (
          <p>Loading catalog...</p>
        ) : catalog && catalog.length > 0 ? (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
            {catalog.map((book: LibraryBook) => (
              <Box
                key={book.id} className="hover:bg-muted/50" sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 2, border: 1, borderColor: 'divider', borderRadius: '8px' }}>
                <Box sx={{ flex: 1 }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <Box component="h4" sx={{ fontWeight: 500 }}>{book.title}</Box>
                    {book.category && <Badge variant="outline" sx={{ fontSize: '0.75rem' }}>{book.category}</Badge>}
                  </Box>
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                    {book.author} {book.isbn && `\u2022 ISBN: ${book.isbn}`}
                  </Box>
                </Box>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                  <Box sx={{ textAlign: 'right' }}>
                    <Box component="p" sx={{ fontWeight: 500 }}>{book.available_copies} / {book.total_copies}</Box>
                    <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Available</Box>
                  </Box>
                  <Button
                    size="sm"
                    disabled={book.available_copies === 0}
                    onClick={() => onIssueBook(book)}
                  >
                    Issue
                  </Button>
                </Box>
              </Box>
            ))}
          </Box>
        ) : (
          <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
            <MenuBookIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 1, opacity: 0.5 }} />
            <p>{searchTerm ? `No books found matching "${searchTerm}"` : "No books in catalog"}</p>
          </Box>
        )}
      </CardContent>
    </Card>
  );
}
