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

interface OverdueBook { id: string; book_title: string; borrower_name: string; borrower_type: string; due_date: string; borrowed_at: string; }

export default function OverdueBooks() {
  const { t } = useTranslation('pages');
  const { data: overdueBooks, isLoading, error: overdueBooksError } = useOverdueBooks();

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
  const typedBooks = (overdueBooks || []) as unknown as OverdueBook[];
  const criticalOverdue = typedBooks.filter(b => differenceInDays(new Date(), new Date(b.due_date)) > 14);
  const recentOverdue = typedBooks.filter(b => differenceInDays(new Date(), new Date(b.due_date)) <= 14);

  return (
    <div className="space-y-6">
      <PageHeader title="Overdue Books" description="Track and manage overdue library books" />

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Overdue</CardTitle>
            <WarningIcon className="h-4 w-4 text-red-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-red-600">{typedBooks.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Critical (14+ days)</CardTitle>
            <WarningIcon className="h-4 w-4 text-orange-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-orange-600">{criticalOverdue.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Recent Overdue</CardTitle>
            <AccessTimeIcon className="h-4 w-4 text-yellow-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-yellow-600">{recentOverdue.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Books Affected</CardTitle>
            <BookIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">{new Set(typedBooks.map(b => b.book_title)).size}</div></CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Overdue Items</CardTitle><CardDescription>{typedBooks.length} overdue books</CardDescription></CardHeader>
        <CardContent>
          {typedBooks.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow><TableHead>Book</TableHead><TableHead>Borrower</TableHead><TableHead>Type</TableHead><TableHead>Due Date</TableHead><TableHead className="text-center">Days Overdue</TableHead></TableRow>
              </TableHeader>
              <TableBody>
                {typedBooks.map((book) => {
                  const daysOverdue = differenceInDays(new Date(), new Date(book.due_date));
                  return (
                    <TableRow key={book.id}>
                      <TableCell className="font-medium">{book.book_title}</TableCell>
                      <TableCell><div className="flex items-center gap-2"><PersonIcon className="h-4 w-4 text-muted-foreground" />{book.borrower_name}</div></TableCell>
                      <TableCell><Badge variant="outline">{book.borrower_type}</Badge></TableCell>
                      <TableCell>{format(new Date(book.due_date), "MMM d, yyyy")}</TableCell>
                      <TableCell className="text-center"><Badge variant={daysOverdue > 14 ? "destructive" : "default"}>{daysOverdue} days</Badge></TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          ) : (<div className="text-center py-12 text-muted-foreground"><BookIcon className="h-12 w-12 mx-auto mb-4 opacity-20" /><p>No overdue books</p></div>)}
        </CardContent>
      </Card>
    </div>
  );
}
