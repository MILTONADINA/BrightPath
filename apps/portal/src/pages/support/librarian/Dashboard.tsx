import { useState } from "react";
import AddIcon from "@mui/icons-material/Add";
import BarChartIcon from "@mui/icons-material/BarChart";
import BookmarkIcon from "@mui/icons-material/Bookmark";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import ErrorIcon from "@mui/icons-material/Error";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import PeopleIcon from "@mui/icons-material/People";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  useLibraryBooks, useLibraryStats, useLibraryBorrowings, useOverdueBooks,
  useBorrowBook, useReturnBook, LibraryBook,
} from "@/hooks/queries/useLibrary";
import { useStudents } from "@/hooks/queries/useStudents";
import { useTenantConfig } from "@/hooks/useTenantConfig";
import { formatDbDate } from "@/lib/db-calendar-date";
import { shiftCalendarDay, tenantToday } from "@/lib/date/tenant-day";
import Box from "@mui/material/Box";
import { ErrorState } from "@/components/shared/ErrorState";

import { CatalogTab } from "./CatalogTab";
import { CirculationTab, OverdueTab } from "./CirculationTab";
import {  } from "@mui/material";

export default function LibrarianDashboard() {
  const [activeTab, setActiveTab] = useState("catalog");
  const [searchTerm, setSearchTerm] = useState("");
  const [isIssueDialogOpen, setIsIssueDialogOpen] = useState(false);
  const [selectedBook, setSelectedBook] = useState<LibraryBook | null>(null);
  const [borrowerInfo, setBorrowerInfo] = useState({ studentId: "", dueInDays: "14" });

  const { data: stats, isLoading: statsLoading, error: statsError, refetch: refetchStats } = useLibraryStats();
  const { data: catalog, isLoading: catalogLoading, error: catalogError, refetch: refetchCatalog } = useLibraryBooks({ search: searchTerm || undefined });
  const { data: recentLoans, error: loansError, refetch: refetchLoans } = useLibraryBorrowings({ status: 'active' });
  const { data: overdueLoans, error: overdueError, refetch: refetchOverdue } = useOverdueBooks();
  const { data: students, error: studentsError, refetch: refetchStudents } = useStudents();
  const borrowBookMutation = useBorrowBook();
  const returnBookMutation = useReturnBook();
  const { locale, isLoading: tenantConfigLoading } = useTenantConfig();
  const dueDay = shiftCalendarDay(
    tenantToday(locale.timezone),
    parseInt(borrowerInfo.dueInDays),
  );
  // INV-TRUTH-001: a rejected library read is not zero inventory, zero loans,
  // or proof that no overdue items exist. Stop before every KPI/empty branch.
  const readError = statsError || catalogError || loansError || overdueError || studentsError;
  if (readError) return <ErrorState error={readError} retry={() => void Promise.all([refetchStats(), refetchCatalog(), refetchLoans(), refetchOverdue(), refetchStudents()])} />;


  const handleIssueBook = (book: LibraryBook) => {
    setSelectedBook(book);
    setIsIssueDialogOpen(true);
  };

  const handleConfirmIssue = () => {
    if (!selectedBook) return;
    borrowBookMutation.mutate({
      book_id: selectedBook.id,
      borrower_type: 'student',
      student_id: borrowerInfo.studentId,
      due_date: dueDay,
    }, {
      onSuccess: () => {
        setIsIssueDialogOpen(false);
        setSelectedBook(null);
        setBorrowerInfo({ studentId: "", dueInDays: "14" });
      },
    });
  };

  const statCards = [
    { label: "Total Books", value: stats?.totalBooks ?? 0, icon: MenuBookIcon, color: "info.main" },
    { label: "Active Loans", value: stats?.totalBorrowed ?? 0, icon: BookmarkIcon, color: "success.main" },
    { label: "Overdue Items", value: stats?.overdueBorrowings ?? 0, icon: ErrorIcon, color: "error.main" },
    { label: "Active Borrowers", value: stats?.uniqueBorrowers ?? 0, icon: PeopleIcon, color: "secondary.main" },
  ];

  return (
    <Box sx={{ maxWidth: 'lg', mx: 'auto', px: 2, p: 3, display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div>
          <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700, letterSpacing: '-0.015em' }}>Librarian Dashboard</Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>Catalog management, book circulation, and lending operations</Box>
        </div>
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button variant="outline" onClick={() => setActiveTab("reports")}><BarChartIcon sx={{ mr: 1, height: 16, width: 16 }} />Reports</Button>
          <Button disabled title="Catalog editing coming soon" aria-label="Add Book (coming soon)"><AddIcon sx={{ mr: 1, height: 16, width: 16 }} />Add Book</Button>
        </Box>
      </Box>

      {(stats?.overdueBorrowings ?? 0) > 0 && (
        <Card sx={{ bgcolor: 'error.light', borderColor: 'error.light' }}>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1, color: 'error.main' }}>
              <ErrorIcon sx={{ height: 20, width: 20 }} />
              {stats?.overdueBorrowings} Overdue Item{(stats?.overdueBorrowings ?? 0) > 1 ? "s" : ""}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Button size="sm" variant="outline" sx={{ bgcolor: 'background.paper' }} onClick={() => setActiveTab("overdue")}>View Overdue Items</Button>
          </CardContent>
        </Card>
      )}

      <Box sx={{ gridTemplateColumns: { lg: 'repeat(4, 1fr)' }, display: 'grid', gap: 2 }}>
        {statCards.map((stat) => (
          <Card key={stat.label}>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>{stat.label}</CardTitle>
              <stat.icon sx={{ fontSize: 16, color: stat.color }} />
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
                {statsLoading ? "..." : (typeof stat.value === 'number' ? stat.value.toLocaleString() : stat.value)}
              </Box>
            </CardContent>
          </Card>
        ))}
      </Box>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="catalog">Catalog</TabsTrigger>
          <TabsTrigger value="circulation">Circulation</TabsTrigger>
          <TabsTrigger value="overdue">Overdue</TabsTrigger>
          <TabsTrigger value="reports">Reports</TabsTrigger>
        </TabsList>
        <TabsContent value="catalog" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <CatalogTab catalog={catalog} catalogLoading={catalogLoading} searchTerm={searchTerm} onSearchTermChange={setSearchTerm} onIssueBook={handleIssueBook} />
        </TabsContent>
        <TabsContent value="circulation">
          <CirculationTab recentLoans={recentLoans} onReturn={(id) => returnBookMutation.mutate(id)} />
        </TabsContent>
        <TabsContent value="overdue">
          <OverdueTab overdueLoans={overdueLoans} onReturn={(id) => returnBookMutation.mutate(id)} />
        </TabsContent>
        <TabsContent value="reports">
          <Card>
            <CardHeader><CardTitle>Library Reports</CardTitle><CardDescription>Generate usage and inventory reports</CardDescription></CardHeader>
            <CardContent>
              <Box sx={{ gridTemplateColumns: { md: 'repeat(3, 1fr)' }, display: 'grid', gap: 2 }}>
                <Button variant="outline" disabled title="Report export coming soon" aria-label="Circulation Report (coming soon)" sx={{ height: 80, flexDirection: 'column' }}><BarChartIcon sx={{ height: 24, width: 24, mb: 1 }} />Circulation Report</Button>
                <Button variant="outline" disabled title="Report export coming soon" aria-label="Inventory Report (coming soon)" sx={{ height: 80, flexDirection: 'column' }}><MenuBookIcon sx={{ height: 24, width: 24, mb: 1 }} />Inventory Report</Button>
                <Button variant="outline" disabled title="Report export coming soon" aria-label="Borrower Activity (coming soon)" sx={{ height: 80, flexDirection: 'column' }}><PeopleIcon sx={{ height: 24, width: 24, mb: 1 }} />Borrower Activity</Button>
              </Box>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <Dialog open={isIssueDialogOpen} onOpenChange={setIsIssueDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Issue Book</DialogTitle>
            <DialogDescription>{selectedBook?.title} by {selectedBook?.author}</DialogDescription>
          </DialogHeader>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <div>
              <Box component="label" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Borrower (Student)</Box>
              <Select value={borrowerInfo.studentId} onValueChange={(value) => setBorrowerInfo({ ...borrowerInfo, studentId: value })}>
                <SelectTrigger sx={{ mt: 0.5 }}><SelectValue placeholder="Select student" /></SelectTrigger>
                <SelectContent>
                  {students?.map((student) => (
                    <SelectItem key={student.id} value={student.id}>
                      {student.first_name} {student.last_name}
                      {student.admission_number ? ` - ${student.admission_number}` : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Box component="label" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Loan Period</Box>
              <Select value={borrowerInfo.dueInDays} onValueChange={(value) => setBorrowerInfo({ ...borrowerInfo, dueInDays: value })}>
                <SelectTrigger sx={{ mt: 0.5 }}><SelectValue placeholder="Select loan period" /></SelectTrigger>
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
              Due date: {formatDbDate(dueDay, "PPP")}
            </Box>
          </Box>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsIssueDialogOpen(false)}>Cancel</Button>
            <Button onClick={handleConfirmIssue} disabled={tenantConfigLoading || borrowBookMutation.isPending || !borrowerInfo.studentId}>
              {borrowBookMutation.isPending ? "Issuing..." : "Issue Book"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Box>
  );
}
