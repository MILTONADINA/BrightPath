import { useState } from "react";
import AddIcon from "@mui/icons-material/Add";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import SearchIcon from "@mui/icons-material/Search";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/useToast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { fetchLibraryBooksList, addLibraryBook, type LibraryBookListItem } from "@/lib/api/library";
import Box from "@mui/material/Box";

// Mirrors the backend CreateBookDto category vocabulary so an empty/typo
// category can never be submitted (the DTO requires @IsNotEmpty @MaxLength(50)).
const BOOK_CATEGORIES = [
  { value: "textbook", label: "Textbook" },
  { value: "fiction", label: "Fiction" },
  { value: "non_fiction", label: "Non-fiction" },
  { value: "reference", label: "Reference" },
  { value: "periodical", label: "Periodical" },
  { value: "multimedia", label: "Multimedia" },
] as const;

export default function LibraryManagement() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [searchTerm, setSearchTerm] = useState("");
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [newBook, setNewBook] = useState({
    title: "",
    author: "",
    isbn: "",
    category: "",
    total_copies: 1,
  });

  const { data: books, isLoading } = useQuery({
    queryKey: ["library-books", searchTerm],
    queryFn: () => fetchLibraryBooksList(searchTerm || undefined),
  });

  const addBookMutation = useMutation({
    mutationFn: (book: typeof newBook) => addLibraryBook(book),
    onSuccess: () => {
      toast({ title: "Book added successfully" });
      setIsDialogOpen(false);
      setNewBook({ title: "", author: "", isbn: "", category: "", total_copies: 1 });
      return queryClient.invalidateQueries({ queryKey: ["library-books"] });
    },
    onError: (error: Error) => {
      toast({ title: "Error adding book", description: error.message, variant: "destructive" });
    },
  });

  return (
    <Box sx={{ maxWidth: 'lg', mx: 'auto', px: 2, p: 3, display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 1 }}>
            <MenuBookIcon sx={{ height: 32, width: 32 }} />
            Library Management
          </Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>Manage your school library books and checkouts</Box>
        </div>
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button>
              <AddIcon sx={{ height: 16, width: 16, mr: 1 }} />
              Add Book
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Add New Book</DialogTitle>
            </DialogHeader>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <div>
                <Label>Title *</Label>
                <Input
                  value={newBook.title}
                  onChange={(e) => setNewBook({ ...newBook, title: e.target.value })}
                />
              </div>
              <div>
                <Label>Author</Label>
                <Input
                  value={newBook.author}
                  onChange={(e) => setNewBook({ ...newBook, author: e.target.value })}
                />
              </div>
              <div>
                <Label>ISBN</Label>
                <Input
                  value={newBook.isbn}
                  onChange={(e) => setNewBook({ ...newBook, isbn: e.target.value })}
                />
              </div>
              <div>
                <Label>Category *</Label>
                <Select
                  value={newBook.category}
                  onValueChange={(value) => setNewBook({ ...newBook, category: value })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select a category" />
                  </SelectTrigger>
                  <SelectContent>
                    {BOOK_CATEGORIES.map((c) => (
                      <SelectItem key={c.value} value={c.value}>
                        {c.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Total Copies</Label>
                <Input
                  type="number"
                  min="1"
                  value={newBook.total_copies}
                  onChange={(e) => setNewBook({ ...newBook, total_copies: parseInt(e.target.value) })}
                />
              </div>
              <Button
                onClick={() => addBookMutation.mutate(newBook)}
                disabled={addBookMutation.isPending || !newBook.title.trim() || !newBook.category.trim()}
                sx={{ width: '100%' }}
              >
                {addBookMutation.isPending ? "Adding..." : "Add Book"}
              </Button>
            </Box>
          </DialogContent>
        </Dialog>
      </Box>

      <Card>
        <CardHeader>
          <CardTitle>Book Catalog</CardTitle>
          <CardDescription>Search and view all library books</CardDescription>
        </CardHeader>
        <CardContent>
          <Box sx={{ mb: 2 }}>
            <Box sx={{ position: 'relative' }}>
              <SearchIcon sx={{ position: 'absolute', left: 12, top: 12, height: 16, width: 16, color: 'text.secondary' }} />
              <Input
                placeholder="Search by title, author, or ISBN..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                sx={{ pl: 5 }}
              />
            </Box>
          </Box>

          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Title</TableHead>
                <TableHead>Author</TableHead>
                <TableHead>ISBN</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>Available/Total</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={5} sx={{ textAlign: 'center' }}>Loading...</TableCell>
                </TableRow>
              ) : books?.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} sx={{ textAlign: 'center' }}>No books found</TableCell>
                </TableRow>
              ) : (
                books?.map((book: LibraryBookListItem) => (
                  <TableRow key={book.id}>
                    <TableCell sx={{ fontWeight: 500 }}>{book.title}</TableCell>
                    <TableCell>{book.author}</TableCell>
                    <TableCell>{book.isbn}</TableCell>
                    <TableCell>{book.category}</TableCell>
                    <TableCell>
                      <Box component="span" sx={book.available_copies === 0 ? { color: 'error.main' } : {}}>
                        {book.available_copies || 0}/{book.total_copies || 0}
                      </Box>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </Box>
  );
}
