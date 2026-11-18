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
import { useTenantConfig } from "@/hooks/useTenantConfig";

import Box from "@mui/material/Box";
import { formatDbDate } from "@/lib/db-calendar-date";
import { isPastDueDay, tenantToday } from "@/lib/date/tenant-day";

interface LibraryBook { id: string; title: string; author: string; category?: string; copies_total: number; copies_available: number; isbn?: string }
interface LibraryBorrowing { id: string; book_id: string; borrowed_date: string; due_date: string; returned_date?: string | null; fine_amount?: string }

export default function LibraryManagementPage() {
  const { data: books, isLoading: booksLoading, error, } = useLibraryBooks();
  const { data: borrowings, isLoading: transLoading } = useLibraryBorrowings();
  const { locale, formatCurrency } = useTenantConfig();

  const isLoading = booksLoading || transLoading;

  if (isLoading) {
    return <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}><CircularProgress size={32} sx={{ color: 'primary.main' }} /></Box>;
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
  const totalBooks = typedBooks.reduce((s, b) => s + b.copies_total, 0);
  const availableBooks = typedBooks.reduce((s, b) => s + b.copies_available, 0);
  // R121-35 / INV-TIME-001: due_date is a tenant calendar day, not a browser
  // instant; the due day itself remains current until the tenant day advances.
  const today = tenantToday(locale?.timezone);
  const overdueTransactions = typedBorrowings.filter(t => !t.returned_date && isPastDueDay(t.due_date, today));

  // Status colors removed - using inline styles

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Library" description="Manage library books and transactions" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Titles</CardTitle>
            <LibraryBooksIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{typedBooks.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Copies</CardTitle>
            <BookIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>{totalBooks}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Available</CardTitle>
            <BookIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{availableBooks}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Overdue</CardTitle>
            <WarningIcon sx={{ height: 16, width: 16, color: 'error.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'red.600' }}>{overdueTransactions.length}</Box></CardContent>
        </Card>
      </Box>

      <Tabs defaultValue="books" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <TabsList><TabsTrigger value="books">Books</TabsTrigger><TabsTrigger value="transactions">Transactions</TabsTrigger></TabsList>

        <TabsContent value="books">
          <Card>
            <CardHeader><CardTitle>Books</CardTitle><CardDescription>{typedBooks.length} titles</CardDescription></CardHeader>
            <CardContent>
              {typedBooks.length > 0 ? (
                <Table>
                  <TableHeader><TableRow><TableHead>Title</TableHead><TableHead>Author</TableHead><TableHead>Category</TableHead><TableHead sx={{ textAlign: 'center' }}>Total</TableHead><TableHead sx={{ textAlign: 'center' }}>Available</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedBooks.slice(0, 15).map((b) => (
                      <TableRow key={b.id}>
                        <TableCell sx={{ fontWeight: 500 }}>{b.title}</TableCell>
                        <TableCell>{b.author}</TableCell>
                        <TableCell><Badge sx={{ bgcolor: 'primary.light', color: 'primary.main' }}>{b.category || "General"}</Badge></TableCell>
                        <TableCell sx={{ textAlign: 'center' }}>{b.copies_total}</TableCell>
                        <TableCell sx={{ textAlign: 'center' }}><Box component="span" sx={{ color: b.copies_available === 0 ? 'error.main' : 'success.main', fontWeight: b.copies_available === 0 ? 700 : 400 }}>{b.copies_available}</Box></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (<Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}><LibraryBooksIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} /><p>No books</p></Box>)}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="transactions">
          <Card>
            <CardHeader><CardTitle>Borrowings</CardTitle><CardDescription>{typedBorrowings.length} borrowings</CardDescription></CardHeader>
            <CardContent>
              {typedBorrowings.length > 0 ? (
                <Table>
                  <TableHeader><TableRow><TableHead>Borrowed</TableHead><TableHead>Due Date</TableHead><TableHead>Returned</TableHead><TableHead sx={{ textAlign: 'center' }}>Fine</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedBorrowings.slice(0, 15).map((t) => (
                      <TableRow key={t.id}>
                        <TableCell>{t.borrowed_date ? formatDbDate(t.borrowed_date, "MMM d, yyyy") : "-"}</TableCell>
                        <TableCell>{t.due_date ? formatDbDate(t.due_date, "MMM d, yyyy") : "-"}</TableCell>
                        <TableCell>{t.returned_date ? formatDbDate(t.returned_date, "MMM d, yyyy") : "-"}</TableCell>
                        <TableCell sx={{ textAlign: 'center' }}>{t.fine_amount ? formatCurrency(t.fine_amount) : "-"}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (<Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}><AssignmentReturnIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} /><p>No transactions</p></Box>)}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </Box>
  );
}
