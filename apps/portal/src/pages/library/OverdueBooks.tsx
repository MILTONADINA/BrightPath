/**
 * Overdue Books
 * Track and manage overdue library books
 */

import WarningIcon from "@mui/icons-material/Warning";
import { ErrorState } from "@/components/shared/ErrorState";
import BookIcon from "@mui/icons-material/Book";
import PersonIcon from "@mui/icons-material/Person";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { useOverdueBooks } from "@/hooks/queries/useLibraryTransport";
import type { LibraryBorrowing } from "@/lib/api/library/books";
import { useTenantConfig } from "@/hooks/useTenantConfig";

import Box from "@mui/material/Box";
import { formatDbDate } from "@/lib/db-calendar-date";
import { calendarDayDistance, tenantToday } from "@/lib/date/tenant-day";

// The backend GET /library/borrowings?status=overdue returns LibraryBorrowing
// rows (library_borrowings columns + include: { library_books: true }). It does
// NOT expose book_title / borrower_name / borrowed_at — render code must read
// library_books.title, borrower_type, borrower_id and book_id only.
type OverdueBook = LibraryBorrowing;

// No borrower-name include exists on the backend findBorrowings; show the
// borrower type plus a short, non-PII slice of the borrower id.
function borrowerLabel(book: OverdueBook): string {
  const shortId = book.borrower_id ? book.borrower_id.slice(0, 8) : "—";
  return `${book.borrower_type} ${shortId}`;
}

export default function OverdueBooks() {
  const { data: overdueBooks, isLoading, error, } = useOverdueBooks();
  const { locale } = useTenantConfig();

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
  const typedBooks = (overdueBooks || []) as OverdueBook[];
  // R121-35 / INV-TIME-001: overdue age is the distance between tenant days;
  // parsing @db.Date as instants makes DST and the viewer's zone change buckets.
  const today = tenantToday(locale?.timezone);
  const overdueDays = (dueDate: string) => Math.max(0, calendarDayDistance(dueDate, today));
  const criticalOverdue = typedBooks.filter(b => overdueDays(b.due_date) > 14);
  const recentOverdue = typedBooks.filter(b => overdueDays(b.due_date) <= 14);

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Overdue Books" description="Track and manage overdue library books" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Overdue</CardTitle>
            <WarningIcon sx={{ height: 16, width: 16, color: 'error.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'red.600' }}>{typedBooks.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Critical (14+ days)</CardTitle>
            <WarningIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'orange.600' }}>{criticalOverdue.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Recent Overdue</CardTitle>
            <AccessTimeIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'yellow.600' }}>{recentOverdue.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Books Affected</CardTitle>
            <BookIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{new Set(typedBooks.map(b => b.book_id)).size}</Box></CardContent>
        </Card>
      </Box>

      <Card>
        <CardHeader><CardTitle>Overdue Items</CardTitle><CardDescription>{typedBooks.length} overdue books</CardDescription></CardHeader>
        <CardContent>
          {typedBooks.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow><TableHead>Book</TableHead><TableHead>Borrower</TableHead><TableHead>Type</TableHead><TableHead>Due Date</TableHead><TableHead sx={{ textAlign: 'center' }}>Days Overdue</TableHead></TableRow>
              </TableHeader>
              <TableBody>
                {typedBooks.map((book) => {
                  const daysOverdue = overdueDays(book.due_date);
                  return (
                    <TableRow key={book.id}>
                      <TableCell sx={{ fontWeight: 500 }}>{book.library_books?.title ?? "—"}</TableCell>
                      <TableCell><Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}><PersonIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />{borrowerLabel(book)}</Box></TableCell>
                      <TableCell><Badge variant="outline">{book.borrower_type}</Badge></TableCell>
                      <TableCell>{formatDbDate(book.due_date, "MMM d, yyyy")}</TableCell>
                      <TableCell sx={{ textAlign: 'center' }}><Badge variant={daysOverdue > 14 ? "destructive" : "default"}>{daysOverdue} days</Badge></TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          ) : (<Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}><BookIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} /><p>No overdue books</p></Box>)}
        </CardContent>
      </Card>
    </Box>
  );
}
