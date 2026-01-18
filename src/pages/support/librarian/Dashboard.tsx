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
    <div className="container mx-auto p-6 space-y-6">
      {/* Header */}
      <div className="flex justify-between items-start">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Librarian Dashboard</h1>
          <p className="text-muted-foreground">
            Catalog management, book circulation, and lending operations
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline">
            <BarChartIcon className="mr-2 h-4 w-4" />
            Reports
          </Button>
          <Button>
            <AddIcon className="mr-2 h-4 w-4" />
            Add Book
          </Button>
        </div>
      </div>

      {/* Overdue Alert */}
      {(stats?.overdueItems || stats?.overdueBorrowings) && (stats?.overdueItems || stats?.overdueBorrowings || 0) > 0 && (
        <Card className="border-red-200 bg-red-50">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-red-800">
              <ErrorIcon className="h-5 w-5" />
              {stats?.overdueItems || stats?.overdueBorrowings} Overdue Item{(stats?.overdueItems || stats?.overdueBorrowings || 0) > 1 ? "s" : ""}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Button size="sm" variant="outline" className="bg-white" onClick={() => setActiveTab("overdue")}>
              View Overdue Items
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Stats Grid */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {statCards.map((stat) => (
          <Card key={stat.label}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">{stat.label}</CardTitle>
              <stat.icon className={`h-4 w-4 ${stat.color}`} />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {statsLoading ? "..." : (typeof stat.value === 'number' ? stat.value.toLocaleString() : stat.value)}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Main Content */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="catalog">Catalog</TabsTrigger>
          <TabsTrigger value="circulation">Circulation</TabsTrigger>
          <TabsTrigger value="overdue">Overdue</TabsTrigger>
          <TabsTrigger value="reports">Reports</TabsTrigger>
        </TabsList>

        <TabsContent value="catalog" className="space-y-4">
          <Card>
            <CardHeader>
              <div className="flex justify-between items-center">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <MenuBookIcon className="h-5 w-5" />
                    Book Catalog
                  </CardTitle>
                  <CardDescription>Search and manage library collection</CardDescription>
                </div>
                <div className="relative">
                  <SearchIcon className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Search by title, author, ISBN..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="pl-8 w-80"
                  />
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {catalogLoading ? (
                <p>Loading catalog...</p>
              ) : catalog && catalog.length > 0 ? (
                <div className="space-y-3">
                  {catalog.map((book: LibraryBook) => (
                    <div
                      key={book.id}
                      className="flex items-center justify-between p-4 border rounded-lg hover:bg-muted/50"
                    >
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <h4 className="font-medium">{book.title}</h4>
                          {book.category && <Badge variant="outline" className="text-xs">{book.category}</Badge>}
                        </div>
                        <p className="text-sm text-muted-foreground">
                          {book.author} {book.isbn && `• ISBN: ${book.isbn}`}
                        </p>
                      </div>
                      <div className="flex items-center gap-4">
                        <div className="text-right">
                          <p className="font-medium">{book.available_copies} / {book.total_copies}</p>
                          <p className="text-xs text-muted-foreground">Available</p>
                        </div>
                        <Button
                          size="sm"
                          disabled={book.available_copies === 0}
                          onClick={() => handleIssueBook(book)}
                        >
                          Issue
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8 text-muted-foreground">
                  <MenuBookIcon className="h-12 w-12 mx-auto mb-2 opacity-50" />
                  <p>{searchTerm ? `No books found matching "${searchTerm}"` : "No books in catalog"}</p>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="circulation">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <AccessTimeIcon className="h-5 w-5" />
                Recent Loans
              </CardTitle>
              <CardDescription>Active and recently processed loans</CardDescription>
            </CardHeader>
            <CardContent>
              {recentLoans && recentLoans.length > 0 ? (
                <div className="space-y-3">
                  {recentLoans.map((loan: LibraryBorrowing) => (
                    <div
                      key={loan.id}
                      className="flex items-center justify-between p-4 border rounded-lg"
                    >
                      <div>
                        <p className="font-medium">{loan.book?.title || loan.library_books?.title}</p>
                        <p className="text-sm text-muted-foreground">
                          {loan.student?.first_name} {loan.student?.last_name}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          Issued: {format(new Date(loan.borrowed_at || loan.issued_at), "PP")} • Due: {format(new Date(loan.due_date), "PP")}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        {loan.returned_at ? (
                          <Badge variant="secondary">Returned</Badge>
                        ) : new Date(loan.due_date) < new Date() ? (
                          <>
                            <Badge variant="destructive">Overdue</Badge>
                            <Button size="sm" onClick={() => returnBookMutation.mutate(loan.id)}>
                              <CheckCircleIcon className="h-4 w-4 mr-1" />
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
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8 text-muted-foreground">
                  <AccessTimeIcon className="h-12 w-12 mx-auto mb-2 opacity-50" />
                  <p>No loan records found</p>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="overdue">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ErrorIcon className="h-5 w-5 text-red-500" />
                Overdue Items
              </CardTitle>
              <CardDescription>Items past their due date</CardDescription>
            </CardHeader>
            <CardContent>
              {overdueLoans && overdueLoans.length > 0 ? (
                <div className="space-y-3">
                  {overdueLoans.map((loan: LibraryBorrowing) => {
                    const daysOverdue = getOverdueStatus(loan.due_date);
                    return (
                      <div
                        key={loan.id}
                        className="flex items-center justify-between p-4 border border-red-200 rounded-lg bg-red-50"
                      >
                        <div>
                          <p className="font-medium">{loan.book?.title || loan.library_books?.title}</p>
                          <p className="text-sm text-muted-foreground">
                            {loan.student?.first_name} {loan.student?.last_name}
                          </p>
                          <p className="text-xs text-red-600 font-medium">
                            {daysOverdue} day{daysOverdue !== 1 ? "s" : ""} overdue
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <Button size="sm" variant="outline">
                            Send Reminder
                          </Button>
                          <Button size="sm" onClick={() => returnBookMutation.mutate(loan.id)}>
                            Mark Returned
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="text-center py-8 text-muted-foreground">
                  <CheckCircleIcon className="h-12 w-12 mx-auto mb-2 text-green-500" />
                  <p className="font-medium">No overdue items</p>
                  <p className="text-sm">All borrowed items are within their due dates</p>
                </div>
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
              <div className="grid gap-4 md:grid-cols-3">
                <Button variant="outline" className="h-20 flex-col">
                  <BarChartIcon className="h-6 w-6 mb-2" />
                  Circulation Report
                </Button>
                <Button variant="outline" className="h-20 flex-col">
                  <MenuBookIcon className="h-6 w-6 mb-2" />
                  Inventory Report
                </Button>
                <Button variant="outline" className="h-20 flex-col">
                  <PeopleIcon className="h-6 w-6 mb-2" />
                  Borrower Activity
                </Button>
              </div>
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
          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium">Student ID / Admission Number</label>
              <Input
                value={borrowerInfo.studentId}
                onChange={(e) => setBorrowerInfo({ ...borrowerInfo, studentId: e.target.value })}
                placeholder="Enter student ID"
                className="mt-1"
              />
            </div>
            <div>
              <label className="text-sm font-medium">Loan Period</label>
              <Select
                value={borrowerInfo.dueInDays}
                onValueChange={(value) => setBorrowerInfo({ ...borrowerInfo, dueInDays: value })}
              >
                <SelectTrigger className="mt-1">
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
            <div className="text-sm text-muted-foreground">
              <CalendarTodayIcon className="inline h-4 w-4 mr-1" />
              Due date: {format(addDays(new Date(), parseInt(borrowerInfo.dueInDays)), "PPP")}
            </div>
          </div>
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
    </div>
  );
}
