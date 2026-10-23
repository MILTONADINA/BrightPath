/**
 * Library Book Management
 * Manage library books and borrowing
 */

import { useState } from "react";
import { ErrorState } from "@/components/shared/ErrorState";
import { EmptyState } from "@/components/shared/EmptyState";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import AddIcon from "@mui/icons-material/Add";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useLibraryBooks, useLibraryStats, useCreateBook } from "@/hooks/useLibrary";
import { useTenantConfig } from "@/hooks/useTenantConfig";
import type { CreateBookInput } from "@/lib/api/library/books";

import Box from "@mui/material/Box";

// Convenience labels only — the backend column is a free-form VARCHAR(50) NOT NULL,
// not a DB enum. Category is required (CreateBookDto.category is @IsNotEmpty), so we
// default to a valid value and gate the Add button on it.
const BOOK_CATEGORIES = [
  "textbook",
  "fiction",
  "non_fiction",
  "reference",
  "periodical",
  "multimedia",
] as const;

interface LibraryBook {
  id: string; title: string; author: string; isbn?: string; category?: string;
  total_copies: number; available_copies: number; publisher?: string; location?: string;
}

export default function LibraryBookManagement() {
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [newBook, setNewBook] = useState({ title: "", author: "", isbn: "", category: "textbook", total_copies: 1 });

  const { data: books, isLoading, error } = useLibraryBooks();
  const { data: stats, error: statsError } = useLibraryStats();
  const createBook = useCreateBook();
  const { formatCurrency } = useTenantConfig();

  const handleCreate = () => {
    const trimmedIsbn = newBook.isbn.trim();
    // Drop empty optional fields so we send `undefined` (omit) rather than "".
    const payload: CreateBookInput = {
      title: newBook.title.trim(),
      author: newBook.author.trim(),
      category: newBook.category,
      total_copies: newBook.total_copies,
      available_copies: newBook.total_copies,
      ...(trimmedIsbn ? { isbn: trimmedIsbn } : {}),
    };
    createBook.mutate(payload, {
      onSuccess: () => { setShowCreateDialog(false); setNewBook({ title: "", author: "", isbn: "", category: "textbook", total_copies: 1 }); },
    });
  };

  if (isLoading) {
    return <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}><CircularProgress size={32} sx={{ color: 'primary.main' }} /></Box>;
  }


  // Error state
  if (error || statsError) {
    return (
      <ErrorState
        error={error || statsError}
        title="Failed to load"
        message="Please try again or contact support."
      />
    );
  }
  const typedBooks = (books || []) as LibraryBook[];

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <PageHeader title="Library Management" description="Manage books and borrowing" />
        <Button onClick={() => setShowCreateDialog(true)}><AddIcon sx={{ height: 16, width: 16, mr: 1 }} />Add Book</Button>
      </Box>

      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Books</CardTitle>
            <MenuBookIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{stats?.totalBooks || typedBooks.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Borrowed</CardTitle>
            <MenuBookIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'orange.600' }}>{stats?.totalBorrowed || 0}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Overdue</CardTitle>
            <MenuBookIcon sx={{ height: 16, width: 16, color: 'error.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'red.600' }}>{stats?.overdueBorrowings || 0}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Pending Fines</CardTitle>
            <MenuBookIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>{formatCurrency(stats?.pendingFinesAmount ?? '0.00')}</Box></CardContent>
        </Card>
      </Box>

      <Card>
        <CardHeader><CardTitle>Books</CardTitle><CardDescription>{typedBooks.length} books in library</CardDescription></CardHeader>
        <CardContent>
          {typedBooks.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow><TableHead>Title</TableHead><TableHead>Author</TableHead><TableHead>Category</TableHead><TableHead>ISBN</TableHead><TableHead sx={{ textAlign: 'center' }}>Available</TableHead></TableRow>
              </TableHeader>
              <TableBody>
                {typedBooks.map((b) => (
                  <TableRow key={b.id}>
                    <TableCell sx={{ fontWeight: 500 }}>{b.title}</TableCell>
                    <TableCell>{b.author}</TableCell>
                    <TableCell><Badge variant="outline">{b.category || "General"}</Badge></TableCell>
                    <TableCell>{b.isbn || "-"}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>
                      <Badge variant={b.available_copies > 0 ? "default" : "destructive"}>{b.available_copies}/{b.total_copies}</Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <EmptyState
              icon={MenuBookIcon}
              title="No books in library"
              description="Add books to the library to get started."
              actionLabel="Add Book"
              onAction={() => setShowCreateDialog(true)}
            />
          )}
        </CardContent>
      </Card>

      <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
        <DialogContent>
          <DialogHeader><DialogTitle>Add Book</DialogTitle></DialogHeader>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}><Label>Title</Label><Input value={newBook.title} onChange={(e) => setNewBook({ ...newBook, title: e.target.value })} /></Box>
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}><Label>Author</Label><Input value={newBook.author} onChange={(e) => setNewBook({ ...newBook, author: e.target.value })} /></Box>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}><Label>ISBN</Label><Input value={newBook.isbn} onChange={(e) => setNewBook({ ...newBook, isbn: e.target.value })} /></Box>
            </Box>
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label>Category</Label>
                <Select value={newBook.category} onValueChange={(v) => setNewBook({ ...newBook, category: v })}>
                  <SelectTrigger><SelectValue placeholder="Select category" /></SelectTrigger>
                  <SelectContent>
                    {BOOK_CATEGORIES.map((c) => (
                      <SelectItem key={c} value={c}>{c.replace(/_/g, " ")}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Box>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}><Label>Copies</Label><Input type="number" value={newBook.total_copies} onChange={(e) => setNewBook({ ...newBook, total_copies: parseInt(e.target.value) || 1 })} /></Box>
            </Box>
          </Box>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCreateDialog(false)}>Cancel</Button>
            <Button onClick={handleCreate} disabled={!newBook.title.trim() || !newBook.author.trim() || !newBook.category || createBook.isPending}>{createBook.isPending ? "Adding..." : "Add"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Box>
  );
}
