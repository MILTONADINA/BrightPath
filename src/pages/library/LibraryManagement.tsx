import { useState } from "react";
import AddIcon from "@mui/icons-material/Add";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import SearchIcon from "@mui/icons-material/Search";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";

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
    copies_total: 1,
  });

  const { data: books, isLoading } = useQuery({
    queryKey: ["library-books", searchTerm],
    queryFn: async () => {
      // Explicit columns to prevent over-fetching, limit to prevent unbounded queries
      let query = supabase
        .from("library_books")
        .select("id, title, author, isbn, publisher, category, total_copies, available_copies, created_at, updated_at")
        .order("title")
        .limit(1000); // Prevent unbounded queries

      if (searchTerm && searchTerm.trim()) {
        // Sanitize search query to prevent SQL injection
        const { sanitizeSearchQuery } = await import("@/lib/input-sanitization");
        const sanitizedQuery = sanitizeSearchQuery(searchTerm.trim());
        query = query.or(`title.ilike.%${sanitizedQuery}%,author.ilike.%${sanitizedQuery}%,isbn.ilike.%${sanitizedQuery}%`);
      }

      const { data, error } = await query;
      if (error) throw error;
      return data;
    },
  });

  const addBookMutation = useMutation({
    mutationFn: async (book: typeof newBook) => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        toast({
          title: "Authentication Required",
          description: "Please log in to add books.",
          variant: "destructive",
        });
        return;
      }

      const { data: profile } = await supabase
        .from("profiles")
        .select("tenant_id")
        .eq("id", user.id)
        .single();

      const { data, error } = await supabase
        .from("library_books")
        .insert([{
          ...book,
          tenant_id: profile?.tenant_id,
          copies_available: book.copies_total,
        }])
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["library-books"] });
      toast({ title: "Book added successfully" });
      setIsDialogOpen(false);
      setNewBook({ title: "", author: "", isbn: "", category: "", copies_total: 1 });
    },
    onError: (error: Error) => {
      toast({ title: "Error adding book", description: error.message, variant: "destructive" });
    },
  });

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-2">
            <MenuBookIcon className="h-8 w-8" />
            Library Management
          </h1>
          <p className="text-muted-foreground">Manage your school library books and checkouts</p>
        </div>
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button>
              <AddIcon className="h-4 w-4 mr-2" />
              Add Book
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Add New Book</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <Label>Title</Label>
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
                <Label>Category</Label>
                <Input
                  value={newBook.category}
                  onChange={(e) => setNewBook({ ...newBook, category: e.target.value })}
                />
              </div>
              <div>
                <Label>Total Copies</Label>
                <Input
                  type="number"
                  min="1"
                  value={newBook.copies_total}
                  onChange={(e) => setNewBook({ ...newBook, copies_total: parseInt(e.target.value) })}
                />
              </div>
              <Button onClick={() => addBookMutation.mutate(newBook)} className="w-full">
                Add Book
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Book Catalog</CardTitle>
          <CardDescription>Search and view all library books</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="mb-4">
            <div className="relative">
              <SearchIcon className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search by title, author, or ISBN..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
              />
            </div>
          </div>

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
                  <TableCell colSpan={5} className="text-center">Loading...</TableCell>
                </TableRow>
              ) : books?.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center">No books found</TableCell>
                </TableRow>
              ) : (
                books?.map((book) => (
                  <TableRow key={book.id}>
                    <TableCell className="font-medium">{book.title}</TableCell>
                    <TableCell>{book.author}</TableCell>
                    <TableCell>{book.isbn}</TableCell>
                    <TableCell>{book.category}</TableCell>
                    <TableCell>
                      <span className={(book as { available_copies?: number }).available_copies === 0 ? "text-destructive" : ""}>
                        {(book as { available_copies?: number }).available_copies || 0}/{(book as { total_copies?: number }).total_copies || 0}
                      </span>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
