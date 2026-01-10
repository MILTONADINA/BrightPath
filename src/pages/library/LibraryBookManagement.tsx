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
import { useLibraryBooks, useLibraryStats, useCreateBook } from "@/hooks/useLibrary";
import { useTranslation } from "react-i18next";

interface LibraryBook {
  id: string; title: string; author: string; isbn?: string; category?: string;
  total_copies: number; available_copies: number; publisher?: string; location?: string;
}

export default function LibraryBookManagement() {
  const { t } = useTranslation('pages');
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [newBook, setNewBook] = useState({ title: "", author: "", isbn: "", category: "", total_copies: 1 });

  const { data: books, isLoading, error: booksError } = useLibraryBooks();
  const { data: stats, error: statsError } = useLibraryStats();
  const createBook = useCreateBook();

  const handleCreate = () => {
    createBook.mutate({ ...newBook, available_copies: newBook.total_copies } as Partial<LibraryBook>, {
      onSuccess: () => { setShowCreateDialog(false); setNewBook({ title: "", author: "", isbn: "", category: "", total_copies: 1 }); },
    });
  };

  if (isLoading) {
    return <div className="flex items-center justify-center min-h-[400px]"><CircularProgress className="h-8 w-8 animate-spin text-primary" /></div>;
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
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <PageHeader title="Library Management" description="Manage books and borrowing" />
        <Button onClick={() => setShowCreateDialog(true)}><AddIcon className="h-4 w-4 mr-2" />Add Book</Button>
      </div>

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Books</CardTitle>
            <MenuBookIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">{stats?.totalBooks || typedBooks.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Borrowed</CardTitle>
            <MenuBookIcon className="h-4 w-4 text-orange-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-orange-600">{stats?.totalBorrowed || 0}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Overdue</CardTitle>
            <MenuBookIcon className="h-4 w-4 text-red-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-red-600">{stats?.overdueBorrowings || 0}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Pending Fines</CardTitle>
            <MenuBookIcon className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-purple-600">KES {stats?.pendingFinesAmount || 0}</div></CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Books</CardTitle><CardDescription>{typedBooks.length} books in library</CardDescription></CardHeader>
        <CardContent>
          {typedBooks.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow><TableHead>Title</TableHead><TableHead>Author</TableHead><TableHead>Category</TableHead><TableHead>ISBN</TableHead><TableHead className="text-center">Available</TableHead></TableRow>
              </TableHeader>
              <TableBody>
                {typedBooks.map((b) => (
                  <TableRow key={b.id}>
                    <TableCell className="font-medium">{b.title}</TableCell>
                    <TableCell>{b.author}</TableCell>
                    <TableCell><Badge variant="outline">{b.category || "General"}</Badge></TableCell>
                    <TableCell>{b.isbn || "-"}</TableCell>
                    <TableCell className="text-center">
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
          <div className="space-y-4">
            <div className="space-y-2"><Label>Title</Label><Input value={newBook.title} onChange={(e) => setNewBook({ ...newBook, title: e.target.value })} /></div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2"><Label>Author</Label><Input value={newBook.author} onChange={(e) => setNewBook({ ...newBook, author: e.target.value })} /></div>
              <div className="space-y-2"><Label>ISBN</Label><Input value={newBook.isbn} onChange={(e) => setNewBook({ ...newBook, isbn: e.target.value })} /></div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2"><Label>Category</Label><Input value={newBook.category} onChange={(e) => setNewBook({ ...newBook, category: e.target.value })} /></div>
              <div className="space-y-2"><Label>Copies</Label><Input type="number" value={newBook.total_copies} onChange={(e) => setNewBook({ ...newBook, total_copies: parseInt(e.target.value) || 1 })} /></div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCreateDialog(false)}>Cancel</Button>
            <Button onClick={handleCreate} disabled={!newBook.title || !newBook.author || createBook.isPending}>{createBook.isPending ? "Adding..." : "Add"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
