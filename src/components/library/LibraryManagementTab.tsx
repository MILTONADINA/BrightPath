import { useState, useMemo } from "react";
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
import { AddBookDialog } from "./BookDialog";
import { IssueBookDialog } from "./IssueBookDialog";
import { useLibraryBooks, useLibraryTransactions } from "@/hooks/useLibrary";
import { format } from "date-fns";
import { Box } from "@mui/material";

export function LibraryManagementTab() {
  const [addBookOpen, setAddBookOpen] = useState(false);
  const [issueBookOpen, setIssueBookOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  
  const { data: books, isLoading: booksLoading } = useLibraryBooks();
  const { data: transactions, isLoading: transactionsLoading } = useLibraryTransactions();

  // Calculate library stats from real data
  const libraryStats = useMemo(() => {
    if (!books) return { totalBooks: 0, availableBooks: 0, issuedBooks: 0, overdueBooks: 0 };
    
    const totalBooks = books.reduce((sum, book) => sum + book.total_copies, 0);
    const availableBooks = books.reduce((sum, book) => sum + book.available_copies, 0);
    const issuedBooks = totalBooks - availableBooks;
    
    const now = new Date();
    const overdueBooks = transactions?.filter(t => 
      t.status === 'issued' && new Date(t.due_date) < now
    ).length || 0;
    
    return { totalBooks, availableBooks, issuedBooks, overdueBooks };
  }, [books, transactions]);

  // Filter books based on search
  const filteredBooks = useMemo(() => {
    if (!books) return [];
    if (!searchQuery) return books;
    
    const query = searchQuery.toLowerCase();
    return books.filter(book => 
      book.title.toLowerCase().includes(query) ||
      book.author.toLowerCase().includes(query) ||
      book.isbn?.toLowerCase().includes(query)
    );
  }, [books, searchQuery]);

  // Get recent transactions
  const recentTransactions = useMemo(() => {
    if (!transactions) return [];
    return transactions.slice(0, 10);
  }, [transactions]);

  const getStatusColor = (status: string) => {
    switch (status) {
      case "active":
        return "default";
      case "overdue":
        return "destructive";
      case "returned":
        return "secondary";
      default:
        return "outline";
    }
  };

  if (booksLoading || transactionsLoading) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', py: { md: 4 } }}>
        <CircularProgress sx={{ height: { sm: 24 }, width: { sm: 24 }, animation: 'spin 1s linear infinite', color: 'primary.main' }} />
      </Box>
    );
  }

  return (
    <Box sx={{ display: { md: 'flex' }, flexDirection: { md: 'column' }, gap: { md: 2 } }}>
      <Box sx={{ display: 'flex', flexDirection: { sm: 'row' }, alignItems: { sm: 'center' }, justifyContent: { sm: 'space-between' }, gap: { sm: 1.5 } }}>
        <div>
          <Box component="h2" sx={{ fontSize: { md: '1.125rem' }, fontWeight: 700 }}>Library Management</Box>
          <Box component="p" sx={{ color: 'text.secondary', fontSize: { md: '0.75rem' } }}>
            Manage books, track borrowing, and monitor returns
          </Box>
        </div>
        <Box sx={{ display: 'flex', gap: { sm: 0.75 } }}>
          <Button variant="outline" onClick={() => setIssueBookOpen(true)} sx={{ flex: { sm: 'none' }, minHeight: { sm: '40px' } }}>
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
              <div>
                <Box component="p" sx={{ fontSize: { sm: '0.75rem', md: '0.625rem' }, color: 'text.secondary' }}>Total Books</Box>
                <Box component="p" sx={{ fontSize: { md: '1.125rem' }, fontWeight: 700, mt: 0.5 }}>{libraryStats.totalBooks}</Box>
              </div>
              <MenuBookIcon sx={{ height: { md: 20 }, width: { md: 20 }, color: 'primary.main', flexShrink: 0 }} />
            </Box>
          </CardContent>
        </Card>

        <Card>
          <CardContent sx={{ pt: { md: 2 } }}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
              <div>
                <Box component="p" sx={{ fontSize: { sm: '0.75rem', md: '0.625rem' }, color: 'text.secondary' }}>Available</Box>
                <Box component="p" sx={{ fontSize: { md: '1.125rem' }, fontWeight: 700, color: 'success.main', mt: 0.5 }}>
                  {libraryStats.availableBooks}
                </Box>
              </div>
              <MenuBookIcon sx={{ height: { md: 20 }, width: { md: 20 }, color: 'success.main', flexShrink: 0 }} />
            </Box>
          </CardContent>
        </Card>

        <Card>
          <CardContent sx={{ pt: { md: 2 } }}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
              <div>
                <Box component="p" sx={{ fontSize: { sm: '0.75rem', md: '0.625rem' }, color: 'text.secondary' }}>Issued</Box>
                <Box component="p" sx={{ fontSize: { md: '1.125rem' }, fontWeight: 700, color: 'warning.main', mt: 0.5 }}>
                  {libraryStats.issuedBooks}
                </Box>
              </div>
              <PeopleIcon sx={{ height: { md: 20 }, width: { md: 20 }, color: 'warning.main', flexShrink: 0 }} />
            </Box>
          </CardContent>
        </Card>

        <Card>
          <CardContent sx={{ pt: { md: 2 } }}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
              <div>
                <Box component="p" sx={{ fontSize: { sm: '0.75rem', md: '0.625rem' }, color: 'text.secondary' }}>Overdue</Box>
                <Box component="p" sx={{ fontSize: { md: '1.125rem' }, fontWeight: 700, color: 'error.main', mt: 0.5 }}>
                  {libraryStats.overdueBooks}
                </Box>
              </div>
              <ErrorIcon sx={{ height: { md: 20 }, width: { md: 20 }, color: 'error.main', flexShrink: 0 }} />
            </Box>
          </CardContent>
        </Card>
      </Box>

      {/* Books Inventory */}
      <Card>
        <CardHeader>
          <Box sx={{ display: 'flex', flexDirection: { sm: 'row' }, alignItems: { sm: 'center' }, justifyContent: { sm: 'space-between' }, gap: { sm: 1.5 } }}>
            <div>
              <CardTitle sx={{ fontSize: { md: '1rem' } }}>Books Inventory</CardTitle>
              <CardDescription sx={{ fontSize: { sm: '0.75rem' } }}>All books in the library collection</CardDescription>
            </div>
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
                    <TableCell>{book.total_copies}</TableCell>
                    <TableCell>
                      <Box component="span" sx={{ color: 'success.main', fontWeight: 500 }}>{book.available_copies}</Box>
                    </TableCell>
                    <TableCell>
                      <Box component="span" sx={{ color: 'warning.main', fontWeight: 500 }}>
                        {book.total_copies - book.available_copies}
                      </Box>
                    </TableCell>
                    <TableCell>
                      <Button 
                        variant="ghost" 
                        size="sm"
                        onClick={() => setIssueBookOpen(true)}
                        disabled={book.available_copies === 0}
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
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Student</TableHead>
                <TableHead>Book</TableHead>
                <TableHead>Issue Date</TableHead>
                <TableHead>Due Date</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {recentTransactions.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                    No book issues yet
                  </TableCell>
                </TableRow>
              ) : (
                recentTransactions.map((transaction) => {
                  const isOverdue = transaction.status === 'issued' && 
                    new Date(transaction.due_date) < new Date();
                  const status = isOverdue ? 'overdue' : transaction.status;
                  
                  return (
                    <TableRow key={transaction.id}>
                      <TableCell>
                        <div>
                          <Box component="p" sx={{ fontWeight: 500 }}>
                            {transaction.student?.profile?.full_name || 'Unknown'}
                          </Box>
                          <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                            {transaction.student?.admission_number || '-'}
                          </Box>
                        </div>
                      </TableCell>
                      <TableCell>{transaction.book?.title || 'Unknown'}</TableCell>
                      <TableCell>{format(new Date(transaction.issue_date), 'PP')}</TableCell>
                      <TableCell>{format(new Date(transaction.due_date), 'PP')}</TableCell>
                      <TableCell>
                        <Badge variant={getStatusColor(status)}>{status}</Badge>
                      </TableCell>
                      <TableCell>
                        {transaction.status === 'issued' && (
                          <Button variant="outline" size="sm">
                            Return
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <AddBookDialog open={addBookOpen} onOpenChange={setAddBookOpen} />
      <IssueBookDialog open={issueBookOpen} onOpenChange={setIssueBookOpen} />
    </Box>
  );
}
