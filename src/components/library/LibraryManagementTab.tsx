import { useState, useMemo } from "react";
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
import { Plus, Search, BookOpen, Users, Calendar, AlertCircle, Loader2 } from "lucide-react";
import { AddBookDialog } from "./AddBookDialog";
import { IssueBookDialog } from "./IssueBookDialog";
import { useLibraryBooks, useLibraryTransactions } from "@/hooks/useLibrary";
import { format } from "date-fns";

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
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">Library Management</h2>
          <p className="text-muted-foreground">
            Manage books, track borrowing, and monitor returns
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => setIssueBookOpen(true)}>
            <Calendar className="h-4 w-4 mr-2" />
            Issue Book
          </Button>
          <Button onClick={() => setAddBookOpen(true)}>
            <Plus className="h-4 w-4 mr-2" />
            Add Book
          </Button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Total Books</p>
                <p className="text-2xl font-bold mt-1">{libraryStats.totalBooks}</p>
              </div>
              <BookOpen className="h-8 w-8 text-primary" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Available</p>
                <p className="text-2xl font-bold text-success mt-1">
                  {libraryStats.availableBooks}
                </p>
              </div>
              <BookOpen className="h-8 w-8 text-success" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Issued</p>
                <p className="text-2xl font-bold text-warning mt-1">
                  {libraryStats.issuedBooks}
                </p>
              </div>
              <Users className="h-8 w-8 text-warning" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Overdue</p>
                <p className="text-2xl font-bold text-destructive mt-1">
                  {libraryStats.overdueBooks}
                </p>
              </div>
              <AlertCircle className="h-8 w-8 text-destructive" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Books Inventory */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Books Inventory</CardTitle>
              <CardDescription>All books in the library collection</CardDescription>
            </div>
            <div className="flex items-center gap-2">
              <div className="relative">
                <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input 
                  placeholder="Search books..." 
                  className="pl-8 w-64"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>
            </div>
          </div>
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
                  <TableCell colSpan={8} className="text-center py-8 text-muted-foreground">
                    {searchQuery ? "No books found matching your search" : "No books in library yet"}
                  </TableCell>
                </TableRow>
              ) : (
                filteredBooks.map((book) => (
                  <TableRow key={book.id}>
                    <TableCell className="font-medium">{book.title}</TableCell>
                    <TableCell>{book.author}</TableCell>
                    <TableCell>{book.isbn || '-'}</TableCell>
                    <TableCell>
                      <Badge variant="outline">{book.category}</Badge>
                    </TableCell>
                    <TableCell>{book.total_copies}</TableCell>
                    <TableCell>
                      <span className="text-success font-medium">{book.available_copies}</span>
                    </TableCell>
                    <TableCell>
                      <span className="text-warning font-medium">
                        {book.total_copies - book.available_copies}
                      </span>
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
          <CardTitle>Recent Book Issues</CardTitle>
          <CardDescription>Latest book borrowing records</CardDescription>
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
                  <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                    No book issues yet
                  </TableCell>
                </TableRow>
              ) : (
                recentTransactions.map((transaction: any) => {
                  const isOverdue = transaction.status === 'issued' && 
                    new Date(transaction.due_date) < new Date();
                  const status = isOverdue ? 'overdue' : transaction.status;
                  
                  return (
                    <TableRow key={transaction.id}>
                      <TableCell>
                        <div>
                          <p className="font-medium">
                            {transaction.student?.profile?.full_name || 'Unknown'}
                          </p>
                          <p className="text-sm text-muted-foreground">
                            {transaction.student?.admission_number || '-'}
                          </p>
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
    </div>
  );
}
