/**
 * Library Dashboard
 * View and manage library books and borrowings
 */

import MenuBookIcon from "@mui/icons-material/MenuBook";
import { ErrorState } from "@/components/shared/ErrorState";
import BookIcon from "@mui/icons-material/Book";
import HistoryIcon from "@mui/icons-material/History";
import WarningIcon from "@mui/icons-material/Warning";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useLibraryBooks, useLibraryBorrowings, useLibraryStats } from "@/hooks/useLibrary";
import { format } from "date-fns";
import { useTranslation } from "react-i18next";

interface Book { id: string; title: string; author: string; isbn?: string; category?: string; total_copies: number; available_copies: number; }
interface Borrowing { id: string; borrowed_at: string; due_date: string; returned_at?: string; library_books?: { title: string } }

export default function LibraryDashboard() {
  const { t } = useTranslation('pages');
  const { data: books, isLoading: booksLoading, error: booksError } = useLibraryBooks();
  const { data: borrowings, isLoading: borrowingsLoading, error: borrowingsError } = useLibraryBorrowings();
  const { data: stats, error: statsError } = useLibraryStats();

  const isLoading = booksLoading || borrowingsLoading;

  if (isLoading) {
    return <div className="flex items-center justify-center min-h-[400px]"><CircularProgress className="h-8 w-8 animate-spin text-primary" /></div>;
  }


  // Error state
  if (error) {
    return (
      <ErrorState
        error={error}
        title="Failed to load"
        message="Please try again or contact support."
      />
    );
  }
  const typedBooks = (books || []) as Book[];
  const typedBorrowings = (borrowings || []) as Borrowing[];
  const typedStats = stats || { totalBooks: 0, totalBorrowed: 0, overdueBorrowings: 0, pendingFinesAmount: 0 };

  const activeBorrowings = typedBorrowings.filter(b => !b.returned_at);
  const overdue = typedBorrowings.filter(b => !b.returned_at && new Date(b.due_date) < new Date());

  return (
    <div className="space-y-6">
      <PageHeader title="Library Dashboard" description="View and manage library books and borrowings" />

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Books</CardTitle>
            <MenuBookIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">{typedStats.totalBooks || typedBooks.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Borrowed</CardTitle>
            <BookIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-green-600">{typedStats.totalBorrowed || activeBorrowings.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Overdue</CardTitle>
            <WarningIcon className="h-4 w-4 text-red-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-red-600">{typedStats.overdueBorrowings || overdue.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Fines</CardTitle>
            <HistoryIcon className="h-4 w-4 text-orange-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-orange-600">${(typedStats.pendingFinesAmount || 0).toFixed(2)}</div></CardContent>
        </Card>
      </div>

      <Tabs defaultValue="books" className="space-y-4">
        <TabsList><TabsTrigger value="books">Books</TabsTrigger><TabsTrigger value="borrowings">Borrowings</TabsTrigger></TabsList>

        <TabsContent value="books">
          <Card>
            <CardHeader><CardTitle>Books Catalog</CardTitle><CardDescription>{typedBooks.length} books</CardDescription></CardHeader>
            <CardContent>
              {typedBooks.length > 0 ? (
                <Table>
                  <TableHeader><TableRow><TableHead>Title</TableHead><TableHead>Author</TableHead><TableHead>Category</TableHead><TableHead className="text-center">Available</TableHead><TableHead className="text-center">Total</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedBooks.slice(0, 25).map((book) => (
                      <TableRow key={book.id}>
                        <TableCell className="font-medium">{book.title}</TableCell>
                        <TableCell>{book.author}</TableCell>
                        <TableCell><Badge variant="outline">{book.category || "General"}</Badge></TableCell>
                        <TableCell className="text-center"><Badge className={book.available_copies > 0 ? "bg-green-100 text-green-800" : "bg-red-100 text-red-800"}>{book.available_copies}</Badge></TableCell>
                        <TableCell className="text-center">{book.total_copies}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (<div className="text-center py-12 text-muted-foreground"><MenuBookIcon className="h-12 w-12 mx-auto mb-4 opacity-20" /><p>No books</p></div>)}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="borrowings">
          <Card>
            <CardHeader><CardTitle>Active Borrowings</CardTitle><CardDescription>{activeBorrowings.length} active</CardDescription></CardHeader>
            <CardContent>
              {activeBorrowings.length > 0 ? (
                <Table>
                  <TableHeader><TableRow><TableHead>Book</TableHead><TableHead>Borrowed</TableHead><TableHead>Due</TableHead><TableHead className="text-center">Status</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {activeBorrowings.slice(0, 20).map((b) => {
                      const isOverdue = new Date(b.due_date) < new Date();
                      return (
                        <TableRow key={b.id}>
                          <TableCell className="font-medium">{b.library_books?.title || "-"}</TableCell>
                          <TableCell>{format(new Date(b.borrowed_at), "MMM d, yyyy")}</TableCell>
                          <TableCell>{format(new Date(b.due_date), "MMM d, yyyy")}</TableCell>
                          <TableCell className="text-center"><Badge className={isOverdue ? "bg-red-100 text-red-800" : "bg-green-100 text-green-800"}>{isOverdue ? "Overdue" : "Active"}</Badge></TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              ) : (<div className="text-center py-8 text-muted-foreground">No active borrowings</div>)}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
