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
import { format, differenceInDays } from "date-fns";
import { useTranslation } from "react-i18next";
import Box from "@mui/material/Box";

interface OverdueBook { id: string; book_title: string; borrower_name: string; borrower_type: string; due_date: string; borrowed_at: string; }

export default function OverdueBooks() {
  const { t } = useTranslation('pages');
  const { data: overdueBooks, isLoading, error: overdueBooksError } = useOverdueBooks();

  if (isLoading) {
    return <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}><CircularProgress sx={{ height: 32, width: 32, animation: 'spin 1s linear infinite', color: 'primary.main' }} /></Box>;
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
  const typedBooks = (overdueBooks || []) as unknown as OverdueBook[];
  const criticalOverdue = typedBooks.filter(b => differenceInDays(new Date(), new Date(b.due_date)) > 14);
  const recentOverdue = typedBooks.filter(b => differenceInDays(new Date(), new Date(b.due_date)) <= 14);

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
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{new Set(typedBooks.map(b => b.book_title)).size}</Box></CardContent>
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
                  const daysOverdue = differenceInDays(new Date(), new Date(book.due_date));
                  return (
                    <TableRow key={book.id}>
                      <TableCell sx={{ fontWeight: 500 }}>{book.book_title}</TableCell>
                      <TableCell><Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}><PersonIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />{book.borrower_name}</Box></TableCell>
                      <TableCell><Badge variant="outline">{book.borrower_type}</Badge></TableCell>
                      <TableCell>{format(new Date(book.due_date), "MMM d, yyyy")}</TableCell>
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
