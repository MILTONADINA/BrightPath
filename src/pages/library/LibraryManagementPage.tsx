/**
 * Library Management Page
 * Manage library books and transactions
 */

import LibraryBooksIcon from "@mui/icons-material/LibraryBooks";
import { ErrorState } from "@/components/shared/ErrorState";
import BookIcon from "@mui/icons-material/Book";
import AssignmentReturnIcon from "@mui/icons-material/AssignmentReturn";
import WarningIcon from "@mui/icons-material/Warning";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useLibraryBooks, useLibraryBorrowings } from "@/hooks/useLibrary";
import { format } from "date-fns";
import { useTranslation } from "react-i18next";

interface LibraryBook { id: string; title: string; author: string; category?: string; total_copies: number; available_copies: number; isbn?: string }
interface LibraryBorrowing { id: string; book_id: string; borrowed_at: string; due_date: string; returned_at?: string; fine_amount?: number }

export default function LibraryManagementPage() {
  const { t } = useTranslation('pages');
  const { data: books, isLoading: booksLoading, error: booksError } = useLibraryBooks();
  const { data: borrowings, isLoading: borrowingsLoading, error: borrowingsError } = useLibraryBorrowings();

  const isLoading = booksLoading || transLoading;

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
  const typedBooks = (books || []) as LibraryBook[];
  const typedBorrowings = (borrowings || []) as LibraryBorrowing[];
  const totalBooks = typedBooks.reduce((s, b) => s + b.total_copies, 0);
  const availableBooks = typedBooks.reduce((s, b) => s + b.available_copies, 0);
  const overdueTransactions = typedBorrowings.filter(t => !t.returned_at && new Date(t.due_date) < new Date());

  // Status colors removed - using inline styles

  return (
    <div className="space-y-6">
      <PageHeader title="Library" description="Manage library books and transactions" />

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Titles</CardTitle>
            <LibraryBooksIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">{typedBooks.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Copies</CardTitle>
            <BookIcon className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-purple-600">{totalBooks}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Available</CardTitle>
            <BookIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-green-600">{availableBooks}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Overdue</CardTitle>
            <WarningIcon className="h-4 w-4 text-red-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-red-600">{overdueTransactions.length}</div></CardContent>
        </Card>
      </div>

      <Tabs defaultValue="books" className="space-y-4">
        <TabsList><TabsTrigger value="books">Books</TabsTrigger><TabsTrigger value="transactions">Transactions</TabsTrigger></TabsList>

        <TabsContent value="books">
          <Card>
            <CardHeader><CardTitle>Books</CardTitle><CardDescription>{typedBooks.length} titles</CardDescription></CardHeader>
            <CardContent>
              {typedBooks.length > 0 ? (
                <Table>
                  <TableHeader><TableRow><TableHead>Title</TableHead><TableHead>Author</TableHead><TableHead>Category</TableHead><TableHead className="text-center">Total</TableHead><TableHead className="text-center">Available</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedBooks.slice(0, 15).map((b) => (
                      <TableRow key={b.id}>
                        <TableCell className="font-medium">{b.title}</TableCell>
                        <TableCell>{b.author}</TableCell>
                        <TableCell><Badge className="bg-blue-100 text-blue-800">{b.category || "General"}</Badge></TableCell>
                        <TableCell className="text-center">{b.total_copies}</TableCell>
                        <TableCell className="text-center"><span className={b.available_copies === 0 ? "text-red-600 font-bold" : "text-green-600"}>{b.available_copies}</span></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (<div className="text-center py-12 text-muted-foreground"><LibraryBooksIcon className="h-12 w-12 mx-auto mb-4 opacity-20" /><p>No books</p></div>)}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="transactions">
          <Card>
            <CardHeader><CardTitle>Borrowings</CardTitle><CardDescription>{typedBorrowings.length} borrowings</CardDescription></CardHeader>
            <CardContent>
              {typedBorrowings.length > 0 ? (
                <Table>
                  <TableHeader><TableRow><TableHead>Borrowed</TableHead><TableHead>Due Date</TableHead><TableHead>Returned</TableHead><TableHead className="text-center">Fine</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedBorrowings.slice(0, 15).map((t) => (
                      <TableRow key={t.id}>
                        <TableCell>{format(new Date(t.borrowed_at), "MMM d, yyyy")}</TableCell>
                        <TableCell>{format(new Date(t.due_date), "MMM d, yyyy")}</TableCell>
                        <TableCell>{t.returned_at ? format(new Date(t.returned_at), "MMM d, yyyy") : "-"}</TableCell>
                        <TableCell className="text-center">{t.fine_amount ? `$${t.fine_amount}` : "-"}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (<div className="text-center py-12 text-muted-foreground"><AssignmentReturnIcon className="h-12 w-12 mx-auto mb-4 opacity-20" /><p>No transactions</p></div>)}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
