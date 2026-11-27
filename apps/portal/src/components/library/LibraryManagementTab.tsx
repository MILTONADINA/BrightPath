import { useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import AddIcon from "@mui/icons-material/Add";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import CircularProgress from "@mui/material/CircularProgress";
import ErrorIcon from "@mui/icons-material/Error";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import PeopleIcon from "@mui/icons-material/People";
import SearchIcon from "@mui/icons-material/Search";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
// Table components still used for Books Inventory table
import { AddBookDialog } from "./BookDialog";
import { RecentBookIssuesTable } from "./RecentBookIssuesTable";
import { useLibraryBooks, useLibraryTransactions, useReturnBook } from "@/hooks/useLibrary";
import { useTenantConfig } from "@/hooks/useTenantConfig";
import { overdueLoans, tenantToday } from "@/pages/library/overdue";
import { Box } from "@mui/material";
import { ErrorState } from "@/components/shared/ErrorState";

export function LibraryManagementTab() {
  const [addBookOpen, setAddBookOpen] = useState(false);
  // FR-021 / FR-008: issuing commits a copy loan at the circulation desk; the
  // retired counter borrow (POST /library/borrow) is no longer called.
  const navigate = useNavigate();
  const openDesk = () => {
    void navigate("/library/desk");
  };
  const [searchQuery, setSearchQuery] = useState("");

  const normalizedSearchQuery = searchQuery.trim();
  // Keep the unfiltered query for the summary cards, while inventory lookup is
  // performed by the server so matches beyond its first 100 sorted rows remain
  // discoverable by title/author/ISBN.
  const { data: books, isLoading: booksLoading, error: booksError, refetch: refetchBooks } = useLibraryBooks();
  const { data: searchedBooks, isLoading: searchLoading, error: searchError, refetch: refetchSearch } = useLibraryBooks(
    normalizedSearchQuery ? { search: normalizedSearchQuery } : undefined,
  );
  const { data: transactions, isLoading: transactionsLoading, error: transactionsError, refetch: refetchTransactions } = useLibraryTransactions();
  const returnBook = useReturnBook();
  const { locale } = useTenantConfig();
  const today = tenantToday(locale.timezone);

  // Calculate library stats from real data
  const libraryStats = useMemo(() => {
    if (!books) return { totalBooks: 0, availableBooks: 0, issuedBooks: 0, overdueBooks: 0 };

    // FR-008: copy counts are derived server-side from registered copies.
    const totalBooks = books.reduce((sum, book) => sum + book.copies_total, 0);
    const availableBooks = books.reduce((sum, book) => sum + book.copies_available, 0);
    const issuedBooks = totalBooks - availableBooks;

    // Mirror the backend overdue derivation: a row is overdue when it is still
    // out and its @db.Date due DAY is before the tenant's resolved day. Comparing
    // UTC midnight to the browser instant marked due-today rows overdue for the
    // whole school day; use the shared rule instead (INV-TIME-001).
    const overdueBooks = overdueLoans(transactions ?? [], today).length;

    return { totalBooks, availableBooks, issuedBooks, overdueBooks };
  }, [books, transactions, today]);

  const filteredBooks = normalizedSearchQuery
    ? (searchedBooks ?? [])
    : (books ?? []);

  // Get recent transactions
  const recentTransactions = useMemo(() => {
    if (!transactions) return [];
    return transactions.slice(0, 10);
  }, [transactions]);

  if (booksLoading || transactionsLoading || (normalizedSearchQuery && searchLoading)) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', py: { md: 4 } }}>
        <CircularProgress sx={{ height: { sm: 24 }, width: { sm: 24 }, animation: 'spin 1s linear infinite', color: 'primary.main' }} />
      </Box>
    );
  }

  const readError = booksError || transactionsError || (normalizedSearchQuery ? searchError : null);
  if (readError) {
    return (
      <ErrorState
        error={readError}
        title="Library data unavailable"
        retry={() => {
          void refetchBooks();
          void refetchTransactions();
          if (normalizedSearchQuery) void refetchSearch();
        }}
      />
    );
  }

  return (
    <Box sx={{ display: { md: 'flex' }, flexDirection: { md: 'column' }, gap: { md: 2 } }}>
      <Box sx={{ display: 'flex', flexDirection: { sm: 'row' }, alignItems: { sm: 'center' }, justifyContent: { sm: 'space-between' }, gap: { sm: 1.5 } }}>
        <Box>
          <Box component="h2" sx={{ fontSize: { md: '1.125rem' }, fontWeight: 700 }}>Library Management</Box>
          <Box component="p" sx={{ color: 'text.secondary', fontSize: { md: '0.75rem' } }}>
            Manage books, track borrowing, and monitor returns
          </Box>
        </Box>
        <Box sx={{ display: 'flex', gap: { sm: 0.75 } }}>
          <Button variant="outline" onClick={openDesk} sx={{ flex: { sm: 'none' }, minHeight: { sm: '40px' } }}>
            <CalendarTodayIcon sx={{ height: { sm: 12 }, width: { sm: 12 }, mr: 1 }} />
            <Box component="span" sx={{ display: { sm: 'inline' } }}>Issue Book</Box>
            <Box component="span" sx={{ display: { sm: 'none' } }}>Issue</Box>
          </Button>
          <Button onClick={() => setAddBookOpen(true)} sx={{ flex: { sm: 'none' }, minHeight: { sm: '40px' } }}>
            <AddIcon sx={{ height: { sm: 12 }, width: { sm: 12 }, mr: 1 }} />
            <Box component="span" sx={{ display: { sm: 'inline' } }}>Add Book</Box>
            <Box component="span" sx={{ display: { sm: 'none' } }}>Add</Box>
          </Button>
        </Box>
      </Box>

      {/* Stats Cards */}
      <Box sx={{ display: 'grid', gap: { sm: 1.5 }, gridTemplateColumns: { md: 'repeat(4, 1fr)' } }}>
        <Card>
          <CardContent sx={{ pt: { md: 2 } }}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
              <Box>
                <Box component="p" sx={{ fontSize: { sm: '0.75rem', md: '0.625rem' }, color: 'text.secondary' }}>Total Books</Box>
                <Box component="p" sx={{ fontSize: { md: '1.125rem' }, fontWeight: 700, mt: 0.5 }}>{libraryStats.totalBooks}</Box>
              </Box>
              <MenuBookIcon sx={{ height: { md: 20 }, width: { md: 20 }, color: 'primary.main', flexShrink: 0 }} />
            </Box>
          </CardContent>
        </Card>

        <Card>
          <CardContent sx={{ pt: { md: 2 } }}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
              <Box>
                <Box component="p" sx={{ fontSize: { sm: '0.75rem', md: '0.625rem' }, color: 'text.secondary' }}>Available</Box>
                <Box component="p" sx={{ fontSize: { md: '1.125rem' }, fontWeight: 700, color: 'success.main', mt: 0.5 }}>
                  {libraryStats.availableBooks}
                </Box>
              </Box>
              <MenuBookIcon sx={{ height: { md: 20 }, width: { md: 20 }, color: 'success.main', flexShrink: 0 }} />
            </Box>
          </CardContent>
        </Card>

        <Card>
          <CardContent sx={{ pt: { md: 2 } }}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
              <Box>
                <Box component="p" sx={{ fontSize: { sm: '0.75rem', md: '0.625rem' }, color: 'text.secondary' }}>Issued</Box>
                <Box component="p" sx={{ fontSize: { md: '1.125rem' }, fontWeight: 700, color: 'warning.main', mt: 0.5 }}>
                  {libraryStats.issuedBooks}
                </Box>
              </Box>
              <PeopleIcon sx={{ height: { md: 20 }, width: { md: 20 }, color: 'warning.main', flexShrink: 0 }} />
            </Box>
          </CardContent>
        </Card>

        <Card>
          <CardContent sx={{ pt: { md: 2 } }}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
              <Box>
                <Box component="p" sx={{ fontSize: { sm: '0.75rem', md: '0.625rem' }, color: 'text.secondary' }}>Overdue</Box>
                <Box component="p" sx={{ fontSize: { md: '1.125rem' }, fontWeight: 700, color: 'error.main', mt: 0.5 }}>
                  {libraryStats.overdueBooks}
                </Box>
              </Box>
              <ErrorIcon sx={{ height: { md: 20 }, width: { md: 20 }, color: 'error.main', flexShrink: 0 }} />
            </Box>
          </CardContent>
        </Card>
      </Box>

      {/* Books Inventory */}
      <Card>
        <CardHeader>
          <Box sx={{ display: 'flex', flexDirection: { sm: 'row' }, alignItems: { sm: 'center' }, justifyContent: { sm: 'space-between' }, gap: { sm: 1.5 } }}>
            <Box>
              <CardTitle sx={{ fontSize: { md: '1rem' } }}>Books Inventory</CardTitle>
              <CardDescription sx={{ fontSize: { sm: '0.75rem' } }}>All books in the library collection</CardDescription>
            </Box>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <Box sx={{ position: 'relative', flex: { sm: 'none' } }}>
                <SearchIcon sx={{ position: 'absolute', top: 10, left: 8, height: { sm: 12 }, width: { sm: 12 }, color: 'text.secondary' }} />
                <Input
                  placeholder="Search books..."
                  sx={{ pl: 4, width: { sm: 256 }, minHeight: { sm: '40px' } }}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </Box>
            </Box>
          </Box>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Title</TableHead>
                <TableHead>Author</TableHead>
                <TableHead>ISBN</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>Total</TableHead>
                <TableHead>Available</TableHead>
                <TableHead>Issued</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredBooks.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                    {searchQuery ? "No books found matching your search" : "No books in library yet"}
                  </TableCell>
                </TableRow>
              ) : (
                filteredBooks.map((book) => (
                  <TableRow key={book.id}>
                    <TableCell sx={{ fontWeight: 500 }}>{book.title}</TableCell>
                    <TableCell>{book.author}</TableCell>
                    <TableCell>{book.isbn || '-'}</TableCell>
                    <TableCell>
                      <Badge variant="outline">{book.category}</Badge>
                    </TableCell>
                    <TableCell>{book.copies_total}</TableCell>
                    <TableCell>
                      <Box component="span" sx={{ color: 'success.main', fontWeight: 500 }}>{book.copies_available}</Box>
                    </TableCell>
                    <TableCell>
                      <Box component="span" sx={{ color: 'warning.main', fontWeight: 500 }}>
                        {book.copies_total - book.copies_available}
                      </Box>
                    </TableCell>
                    <TableCell>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={openDesk}
                        disabled={book.copies_available === 0}
                      >
                        Issue
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Recent Issues */}
      <Card>
        <CardHeader>
          <CardTitle sx={{ fontSize: { md: '1rem' } }}>Recent Book Issues</CardTitle>
          <CardDescription sx={{ fontSize: { sm: '0.75rem' } }}>Latest book borrowing records</CardDescription>
        </CardHeader>
        <CardContent>
          <RecentBookIssuesTable
            transactions={recentTransactions}
            today={today}
            onReturn={(id) => returnBook.mutate(id)}
            isReturning={returnBook.isPending}
          />
        </CardContent>
      </Card>

      <AddBookDialog open={addBookOpen} onOpenChange={setAddBookOpen} />
    </Box>
  );
}
