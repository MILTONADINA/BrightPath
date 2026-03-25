import { useState } from "react";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import AddIcon from "@mui/icons-material/Add";
import BarChartIcon from "@mui/icons-material/BarChart";
import BookmarkIcon from "@mui/icons-material/Bookmark";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import ErrorIcon from "@mui/icons-material/Error";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import PeopleIcon from "@mui/icons-material/People";
import SearchIcon from "@mui/icons-material/Search";
import { ErrorState } from "@/components/shared/ErrorState";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { format, addDays } from "date-fns";
import {
  useLibraryBooks,
  useLibraryStats,
  useLibraryBorrowings,
  useOverdueBooks,
  useBorrowBook,
  useReturnBook,
  LibraryBook,
  LibraryBorrowing,
} from "@/hooks/queries/useLibrary";
import { useTranslation } from "react-i18next";
import Box from "@mui/material/Box";

export default function LibrarianDashboard() {
  const { t } = useTranslation('pages');
  const [activeTab, setActiveTab] = useState("catalog");
  const [searchTerm, setSearchTerm] = useState("");
  const [isIssueDialogOpen, setIsIssueDialogOpen] = useState(false);
  const [selectedBook, setSelectedBook] = useState<LibraryBook | null>(null);
  const [borrowerInfo, setBorrowerInfo] = useState({
    studentId: "",
    dueInDays: "14",
  });

  // Use hooks instead of direct Supabase calls
  const { data: stats, isLoading: statsLoading, error: statsError } = useLibraryStats();
  const { data: catalog, isLoading: catalogLoading, error: catalogError } = useLibraryBooks({ search: searchTerm || undefined });
  const { data: recentLoans, error: recentLoansError } = useLibraryBorrowings({ status: 'active' });
  const { data: overdueLoans, error: overdueLoansError } = useOverdueBooks();
  
  const borrowBookMutation = useBorrowBook();
  const returnBookMutation = useReturnBook();

  const handleIssueBook = (book: LibraryBook) => {
    setSelectedBook(book);
    setIsIssueDialogOpen(true);
  };

  const handleConfirmIssue = () => {
    if (!selectedBook) return;
    
    const dueDate = addDays(new Date(), parseInt(borrowerInfo.dueInDays));
    borrowBookMutation.mutate({
      book_id: selectedBook.id,
      student_id: borrowerInfo.studentId,
      due_date: dueDate.toISOString(),
    }, {
      onSuccess: () => {
        setIsIssueDialogOpen(false);
        setSelectedBook(null);
        setBorrowerInfo({ studentId: "", dueInDays: "14" });
      },
    });
  };

  const getOverdueStatus = (dueDate: string) => {
    const due = new Date(dueDate);
    const today = new Date();
    const daysOverdue = Math.floor((today.getTime() - due.getTime()) / (1000 * 60 * 60 * 24));
    return daysOverdue;
  };

  const statCards = [
    { label: "Total Books", value: stats?.totalBooks || 0, icon: MenuBookIcon, color: "text-blue-600" },
    { label: "Active Loans", value: stats?.activeLoans || stats?.totalBorrowed || 0, icon: BookmarkIcon, color: "text-green-600" },
    { label: "Overdue Items", value: stats?.overdueItems || stats?.overdueBorrowings || 0, icon: ErrorIcon, color: "text-red-600" },
    { label: "Active Borrowers", value: stats?.activeBorrowers || 0, icon: PeopleIcon, color: "text-purple-600" },
  ];

  return (
    <Box sx={{ maxWidth: 'lg', mx: 'auto', px: 2, p: 3, display: 'flex', flexDirection: 'column', gap: 3 }}>
      {/* Header */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div>
          <Box component="h1" className="tracking-tight" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Librarian Dashboard</Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>
            Catalog management, book circulation, and lending operations
          </Box>
        </div>
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button variant="outline">
            <BarChartIcon sx={{ mr: 1, height: 16, width: 16 }} />
            Reports
          </Button>
          <Button>
            <AddIcon sx={{ mr: 1, height: 16, width: 16 }} />
            Add Book
          </Button>
        </Box>
      </Box>

      {/* Overdue Alert */}
      {(stats?.overdueItems || stats?.overdueBorrowings) && (stats?.overdueItems || stats?.overdueBorrowings || 0) > 0 && (
        <Card className="border-red-200" sx={{ bgcolor: 'error.light' }}>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1, color: 'error.main' }}>
              <ErrorIcon sx={{ height: 20, width: 20 }} />
              {stats?.overdueItems || stats?.overdueBorrowings} Overdue Item{(stats?.overdueItems || stats?.overdueBorrowings || 0) > 1 ? "s" : ""}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Button size="sm" variant="outline" sx={{ bgcolor: 'background.paper' }} onClick={() => setActiveTab("overdue")}>
              View Overdue Items
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Stats Grid */}
      <Box sx={{ gridTemplateColumns: { lg: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        {statCards.map((stat) => (
          <Card key={stat.label}>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>{stat.label}</CardTitle>
              <stat.icon className={`h-4 w-4 ${stat.color}`} />
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
                {statsLoading ? "..." : (typeof stat.value === 'number' ? stat.value.toLocaleString() : stat.value)}
              </Box>
            </CardContent>
          </Card>
        ))}
      </Box>

      {/* Main Content */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="catalog">Catalog</TabsTrigger>
          <TabsTrigger value="circulation">Circulation</TabsTrigger>
          <TabsTrigger value="overdue">Overdue</TabsTrigger>
          <TabsTrigger value="reports">Reports</TabsTrigger>
        </TabsList>

        <TabsContent value="catalog" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Card>
            <CardHeader>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <MenuBookIcon sx={{ height: 20, width: 20 }} />
                    Book Catalog
                  </CardTitle>
                  <CardDescription>Search and manage library collection</CardDescription>
                </div>
                <Box sx={{ position: 'relative' }}>
                  <SearchIcon className="top-2.5" sx={{ position: 'absolute', left: 8, height: 16, width: 16, color: 'text.secondary' }} />
                  <Input
                    placeholder="Search by title, author, ISBN..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    sx={{ pl: 4, width: 320 }}
                  />
                </Box>
              </Box>
            </CardHeader>
            <CardContent>
              {catalogLoading ? (
                <p>Loading catalog...</p>
              ) : catalog && catalog.length > 0 ? (
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                  {catalog.map((book: LibraryBook) => (
                    <Box
                      key={book.id} className="hover:bg-muted/50" sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 2, border: 1, borderColor: 'divider', borderRadius: '8px' }}>
                      <Box sx={{ flex: 1 }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                          <Box component="h4" sx={{ fontWeight: 500 }}>{book.title}</Box>
                          {book.category && <Badge variant="outline" sx={{ fontSize: '0.75rem' }}>{book.category}</Badge>}
                        </Box>
                        <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                          {book.author} {book.isbn && `• ISBN: ${book.isbn}`}
                        </Box>
                      </Box>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                        <Box sx={{ textAlign: 'right' }}>
                          <Box component="p" sx={{ fontWeight: 500 }}>{book.available_copies} / {book.total_copies}</Box>
                          <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Available</Box>
                        </Box>
                        <Button
                          size="sm"
                          disabled={book.available_copies === 0}
                          onClick={() => handleIssueBook(book)}
                        >
                          Issue
                        </Button>
                      </Box>
                    </Box>
                  ))}
                </Box>
              ) : (
                <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                  <MenuBookIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 1, opacity: 0.5 }} />
                  <p>{searchTerm ? `No books found matching "${searchTerm}"` : "No books in catalog"}</p>
                </Box>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="circulation">
          <Card>
            <CardHeader>
              <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <AccessTimeIcon sx={{ height: 20, width: 20 }} />
                Recent Loans
              </CardTitle>
              <CardDescription>Active and recently processed loans</CardDescription>
            </CardHeader>
            <CardContent>
              {recentLoans && recentLoans.length > 0 ? (
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                  {recentLoans.map((loan: LibraryBorrowing) => (
                    <Box
                      key={loan.id} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 2, border: 1, borderColor: 'divider', borderRadius: '8px' }}>
                      <div>
                        <Box component="p" sx={{ fontWeight: 500 }}>{loan.book?.title || loan.library_books?.title}</Box>
                        <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                          {loan.student?.first_name} {loan.student?.last_name}
                        </Box>
                        <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                          Issued: {format(new Date(loan.borrowed_at || loan.issued_at), "PP")} • Due: {format(new Date(loan.due_date), "PP")}
                        </Box>
                      </div>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        {loan.returned_at ? (
                          <Badge variant="secondary">Returned</Badge>
                        ) : new Date(loan.due_date) < new Date() ? (
                          <>
                            <Badge variant="destructive">Overdue</Badge>
                            <Button size="sm" onClick={() => returnBookMutation.mutate(loan.id)}>
                              <CheckCircleIcon sx={{ height: 16, width: 16, mr: 0.5 }} />
                              Return
                            </Button>
                          </>
                        ) : (
                          <>
                            <Badge>Active</Badge>
                            <Button size="sm" variant="outline" onClick={() => returnBookMutation.mutate(loan.id)}>
                              Return
                            </Button>
                          </>
                        )}
                      </Box>
                    </Box>
                  ))}
                </Box>
              ) : (
                <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                  <AccessTimeIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 1, opacity: 0.5 }} />
                  <p>No loan records found</p>
                </Box>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="overdue">
          <Card>
            <CardHeader>
              <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <ErrorIcon sx={{ height: 20, width: 20, color: 'error.main' }} />
                Overdue Items
              </CardTitle>
              <CardDescription>Items past their due date</CardDescription>
            </CardHeader>
            <CardContent>
              {overdueLoans && overdueLoans.length > 0 ? (
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                  {overdueLoans.map((loan: LibraryBorrowing) => {
                    const daysOverdue = getOverdueStatus(loan.due_date);
                    return (
                      <Box
                        key={loan.id} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 2, border: 1, borderColor: 'red.200', borderRadius: '8px', bgcolor: 'red.50' }}>
                        <div>
                          <Box component="p" sx={{ fontWeight: 500 }}>{loan.book?.title || loan.library_books?.title}</Box>
                          <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                            {loan.student?.first_name} {loan.student?.last_name}
                          </Box>
                          <Box component="p" sx={{ fontSize: '0.75rem', color: 'error.main', fontWeight: 500 }}>
                            {daysOverdue} day{daysOverdue !== 1 ? "s" : ""} overdue
                          </Box>
                        </div>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                          <Button size="sm" variant="outline">
                            Send Reminder
                          </Button>
                          <Button size="sm" onClick={() => returnBookMutation.mutate(loan.id)}>
                            Mark Returned
                          </Button>
                        </Box>
                      </Box>
                    );
                  })}
                </Box>
              ) : (
                <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                  <CheckCircleIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 1, color: 'success.main' }} />
                  <Box component="p" sx={{ fontWeight: 500 }}>No overdue items</Box>
                  <Box component="p" sx={{ fontSize: '0.875rem' }}>All borrowed items are within their due dates</Box>
                </Box>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="reports">
          <Card>
            <CardHeader>
              <CardTitle>Library Reports</CardTitle>
              <CardDescription>Generate usage and inventory reports</CardDescription>
            </CardHeader>
            <CardContent>
              <Box sx={{ gridTemplateColumns: { md: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 2 }}>
                <Button variant="outline" sx={{ height: 80, flexDirection: 'column' }}>
                  <BarChartIcon sx={{ height: 24, width: 24, mb: 1 }} />
                  Circulation Report
                </Button>
                <Button variant="outline" sx={{ height: 80, flexDirection: 'column' }}>
                  <MenuBookIcon sx={{ height: 24, width: 24, mb: 1 }} />
                  Inventory Report
                </Button>
                <Button variant="outline" sx={{ height: 80, flexDirection: 'column' }}>
                  <PeopleIcon sx={{ height: 24, width: 24, mb: 1 }} />
                  Borrower Activity
                </Button>
              </Box>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Issue Book Dialog */}
      <Dialog open={isIssueDialogOpen} onOpenChange={setIsIssueDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Issue Book</DialogTitle>
            <DialogDescription>
              {selectedBook?.title} by {selectedBook?.author}
            </DialogDescription>
          </DialogHeader>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <div>
              <label sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Student ID / Admission Number</label>
              <Input
                value={borrowerInfo.studentId}
                onChange={(e) => setBorrowerInfo({ ...borrowerInfo, studentId: e.target.value })}
                placeholder="Enter student ID"
                sx={{ mt: 0.5 }}
              />
            </div>
            <div>
              <label sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Loan Period</label>
              <Select
                value={borrowerInfo.dueInDays}
                onValueChange={(value) => setBorrowerInfo({ ...borrowerInfo, dueInDays: value })}
              >
                <SelectTrigger sx={{ mt: 0.5 }}>
                  <SelectValue placeholder="Select loan period" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="7">7 days</SelectItem>
                  <SelectItem value="14">14 days (Standard)</SelectItem>
                  <SelectItem value="21">21 days</SelectItem>
                  <SelectItem value="30">30 days</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
              <CalendarTodayIcon sx={{ display: 'inline', height: 16, width: 16, mr: 0.5 }} />
              Due date: {format(addDays(new Date(), parseInt(borrowerInfo.dueInDays)), "PPP")}
            </Box>
          </Box>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsIssueDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleConfirmIssue}
              disabled={borrowBookMutation.isPending || !borrowerInfo.studentId}
            >
              {borrowBookMutation.isPending ? "Issuing..." : "Issue Book"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Box>
  );
}
