/**
 * Library Dashboard
 * View and manage library books and borrowings
 */

import MenuBookIcon from "@mui/icons-material/MenuBook";
import { isOverdue as isLoanOverdue, overdueLoans, tenantToday } from "./overdue";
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
import { useTenantConfig } from "@/hooks/useTenantConfig";
import { EmptyState } from "@/components/common/EmptyState";
import { useNavigate } from "react-router-dom";

import Box from "@mui/material/Box";
import { formatDbDate } from "@/lib/db-calendar-date";

interface Book { id: string; title: string; author: string; isbn?: string; category?: string; copies_total: number; copies_available: number; }
interface Borrowing { id: string; borrowed_date: string; due_date: string; returned_date?: string | null; library_books?: { title: string } }

export default function LibraryDashboard() {
  // library_fines are recorded in the tenant's currency; the tile printed a
  // hard-coded "$" over a KES/NGN ledger.
  const { formatCurrency, locale } = useTenantConfig();
  const navigate = useNavigate();
  const { data: books, isLoading: booksLoading, error: booksError, refetch: refetchBooks } = useLibraryBooks();
  const { data: borrowings, isLoading: borrowingsLoading, error: borrowingsError, refetch: refetchBorrowings } = useLibraryBorrowings();
  const { data: stats, error: statsError, refetch: refetchStats } = useLibraryStats();

  const isLoading = booksLoading || borrowingsLoading;

  if (isLoading) {
    return <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}><CircularProgress size={32} sx={{ color: 'primary.main' }} /></Box>;
  }


  const error = booksError || borrowingsError || statsError;
  // INV-TRUTH-001: failed library reads are unavailable, not empty books or zero stats.
  if (error) {
    return (
      <ErrorState
        error={error}
        title="Failed to load"
        message="Please try again or contact support."
        retry={() => { void Promise.all([refetchBooks(), refetchBorrowings(), refetchStats()]); }}
      />
    );
  }
  const typedBooks = (books || []) as Book[];
  const typedBorrowings = (borrowings || []) as Borrowing[];
  const typedStats = stats || { totalBooks: 0, totalBorrowed: 0, overdueBorrowings: 0, pendingFinesAmount: '0.00' };

  const activeBorrowings = typedBorrowings.filter(b => !b.returned_date);
  // due_date is @db.Date — a calendar DAY. Comparing it to `new Date()` made a
  // loan due TODAY read as overdue from 00:00 UTC (03:00 in Nairobi), so this
  // tile contradicted the server-filtered /library/overdue list all day.
  // Resolved ONCE here so the tile and the per-row badge below cannot answer
  // from different predicates — the badge used to keep its own `new Date()`
  // comparison and so read "Overdue" on the very loans this tile counted as
  // fine, 87 lines apart in the same component.
  const today = tenantToday(locale?.timezone);
  const overdue = overdueLoans(typedBorrowings, today);

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Library Dashboard" description="View and manage library books and borrowings" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Books</CardTitle>
            <MenuBookIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{typedStats.totalBooks || typedBooks.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Borrowed</CardTitle>
            <BookIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{typedStats.totalBorrowed || activeBorrowings.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Overdue</CardTitle>
            <WarningIcon sx={{ height: 16, width: 16, color: 'error.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'red.600' }}>{/* Read the QUERY, not the zero-filled fallback: `typedStats` is
                  `stats || { …overdueBorrowings: 0 }`, so `0 ?? overdue.length`
                  is 0 and an unresolved or failed /library/stats printed a
                  fabricated zero beside a non-empty overdue list.
                  `undefined ?? …` falls through; a genuine server 0 still wins. */}
              {stats?.overdueBorrowings ?? overdue.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Fines</CardTitle>
            <HistoryIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'orange.600' }}>{formatCurrency(typedStats.pendingFinesAmount || 0)}</Box></CardContent>
        </Card>
      </Box>

      <Tabs defaultValue="books" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <TabsList><TabsTrigger value="books">Books</TabsTrigger><TabsTrigger value="borrowings">Borrowings</TabsTrigger></TabsList>

        <TabsContent value="books">
          <Card>
            <CardHeader><CardTitle>Books Catalog</CardTitle><CardDescription>{typedBooks.length} books</CardDescription></CardHeader>
            <CardContent>
              {typedBooks.length > 0 ? (
                <Table>
                  <TableHeader><TableRow><TableHead>Title</TableHead><TableHead>Author</TableHead><TableHead>Category</TableHead><TableHead sx={{ textAlign: 'center' }}>Available</TableHead><TableHead sx={{ textAlign: 'center' }}>Total</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedBooks.slice(0, 25).map((book) => (
                      <TableRow key={book.id}>
                        <TableCell sx={{ fontWeight: 500 }}>{book.title}</TableCell>
                        <TableCell>{book.author}</TableCell>
                        <TableCell><Badge variant="outline">{book.category || "General"}</Badge></TableCell>
                        <TableCell sx={{ textAlign: 'center' }}><Badge sx={book.copies_available > 0 ? { bgcolor: 'success.light', color: 'success.dark' } : { bgcolor: 'error.light', color: 'error.dark' }}>{book.copies_available}</Badge></TableCell>
                        <TableCell sx={{ textAlign: 'center' }}>{book.copies_total}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (
                <EmptyState
                  icon={MenuBookIcon}
                  title="No books"
                  description="Your library catalogue is empty. Add your first book to start lending."
                  actionLabel="Add book"
                  onAction={() => { void navigate("/library"); /* navigate result is handled by the router */ }}
                />
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="borrowings">
          <Card>
            <CardHeader><CardTitle>Active Borrowings</CardTitle><CardDescription>{activeBorrowings.length} active</CardDescription></CardHeader>
            <CardContent>
              {activeBorrowings.length > 0 ? (
                <Table>
                  <TableHeader><TableRow><TableHead>Book</TableHead><TableHead>Borrowed</TableHead><TableHead>Due</TableHead><TableHead sx={{ textAlign: 'center' }}>Status</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {activeBorrowings.slice(0, 20).map((b) => {
                      const isOverdue = isLoanOverdue(b, today);
                      return (
                        <TableRow key={b.id}>
                          <TableCell sx={{ fontWeight: 500 }}>{b.library_books?.title || "-"}</TableCell>
                          <TableCell>{b.borrowed_date ? formatDbDate(b.borrowed_date, "MMM d, yyyy") : "-"}</TableCell>
                          <TableCell>{formatDbDate(b.due_date, "MMM d, yyyy")}</TableCell>
                          <TableCell sx={{ textAlign: 'center' }}><Badge sx={isOverdue ? { bgcolor: 'error.light', color: 'error.dark' } : { bgcolor: 'success.light', color: 'success.dark' }}>{isOverdue ? "Overdue" : "Active"}</Badge></TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              ) : (<Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>No active borrowings</Box>)}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </Box>
  );
}
