/**
 * Borrowing History
 * View library borrowing history
 */

import { useState } from "react";
import { useTenantConfig } from "@/hooks/useTenantConfig";
import { isOverdue, tenantToday } from "./overdue";
import { ErrorState } from "@/components/shared/ErrorState";
import HistoryIcon from "@mui/icons-material/History";
import BookIcon from "@mui/icons-material/Book";
import PersonIcon from "@mui/icons-material/Person";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useBorrowingHistory } from "@/hooks/queries/useLibraryTransport";
import type { LibraryBorrowing } from "@/lib/api/library/books";
import { format } from "date-fns";

import Box from "@mui/material/Box";

interface BorrowRecord { id: string; book_title: string; borrower_name: string; borrower_type: string; borrowed_date: string; due_date: string; returned_date?: string | null; status: string; }

// Guarded date render: the backend row may omit a date (e.g. returned_date on an
// open loan). date-fns v3 format() throws "Invalid time value" on Invalid Dates,
// which would crash the whole routed page, so fall back to a dash.
const fmt = (v?: string | null): string => {
  const d = v ? new Date(v) : null;
  return d && !isNaN(d.getTime()) ? format(d, "MMM d, yyyy") : "-";
};

// Map the real GET /library/borrowings row (borrowed_date/due_date/returned_date
// + library_books relation, no borrower/name include) to the render shape.
const toRecord = (today: string) => (b: LibraryBorrowing): BorrowRecord => {
  // Derive status purely from the dates: the backend never maintains
  // library_borrowings.status after the DB-default 'borrowed' (borrowBook omits
  // it, returnBook only sets returned_date), so trusting that column would make
  // Returned/Overdue always 0. Mirrors LibraryDashboard/OverdueBooks derivation.
  const derived = b.returned_date
    ? "returned"
    // Calendar-day comparison in the TENANT's zone: `new Date(due) < new Date()`
    // marked a loan due today as overdue from 00:00 UTC onwards.
    : (isOverdue(b, today) ? "overdue" : "borrowed");
  return {
    id: b.id,
    book_title: b.library_books?.title ?? "-",
    borrower_name: b.borrower_id ?? "-",
    borrower_type: b.borrower_type,
    borrowed_date: b.borrowed_date,
    due_date: b.due_date,
    returned_date: b.returned_date,
    status: derived,
  };
};

export default function BorrowingHistory() {
  // The tenant's own zone decides which calendar day "today" is; a UTC
  // comparison marked a loan due today as overdue from 03:00 local in Nairobi.
  const { locale } = useTenantConfig();
  const [borrowerType, setBorrowerType] = useState<"student" | "staff" | undefined>();
  const [borrowerId, setBorrowerId] = useState("");
  const [statusFilter, setStatusFilter] = useState<string | undefined>();

  const { data: history, isLoading, error, } = useBorrowingHistory({
    borrowerType,
    borrowerId: borrowerId || undefined,
    status: statusFilter,
  });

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
  const typedHistory = ((history || []) as unknown as LibraryBorrowing[]).map(toRecord(tenantToday(locale?.timezone)));
  const borrowed = typedHistory.filter(h => h.status === "borrowed");
  const returned = typedHistory.filter(h => h.status === "returned");
  const overdue = typedHistory.filter(h => h.status === "overdue");

  const statusColors: Record<string, "default" | "secondary" | "destructive" | "outline" | "success" | "warning"> = { borrowed: "secondary", returned: "success", overdue: "destructive" };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Borrowing History" description="View library borrowing records" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Records</CardTitle>
            <HistoryIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{typedHistory.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Currently Borrowed</CardTitle>
            <BookIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'orange.600' }}>{borrowed.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Returned</CardTitle>
            <BookIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{returned.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Overdue</CardTitle>
            <BookIcon sx={{ height: 16, width: 16, color: 'error.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'red.600' }}>{overdue.length}</Box></CardContent>
        </Card>
      </Box>

      <Box sx={{ display: 'flex', gap: 2 }}>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label>Borrower Type</Label>
          <Select value={borrowerType || "all"} onValueChange={(v) => setBorrowerType(v === "all" ? undefined : v as "student" | "staff")}>
            <SelectTrigger sx={{ width: '150px' }}><SelectValue placeholder="All types" /></SelectTrigger>
            <SelectContent><SelectItem value="all">All Types</SelectItem><SelectItem value="student">Students</SelectItem><SelectItem value="staff">Staff</SelectItem></SelectContent>
          </Select>
        </Box>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label>Borrower ID</Label>
          <Input value={borrowerId} onChange={(e) => setBorrowerId(e.target.value)} placeholder="Optional..." sx={{ width: '200px' }} />
        </Box>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label>Status</Label>
          <Select value={statusFilter || "all"} onValueChange={(v) => setStatusFilter(v === "all" ? undefined : v)}>
            <SelectTrigger sx={{ width: '150px' }}><SelectValue placeholder="All statuses" /></SelectTrigger>
            <SelectContent><SelectItem value="all">All Statuses</SelectItem><SelectItem value="borrowed">Borrowed</SelectItem><SelectItem value="returned">Returned</SelectItem><SelectItem value="overdue">Overdue</SelectItem></SelectContent>
          </Select>
        </Box>
      </Box>

      <Card>
        <CardHeader><CardTitle>History</CardTitle><CardDescription>{typedHistory.length} records</CardDescription></CardHeader>
        <CardContent>
          {typedHistory.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Book</TableHead><TableHead>Borrower</TableHead><TableHead>Borrowed</TableHead><TableHead>Due</TableHead><TableHead>Returned</TableHead><TableHead sx={{ textAlign: 'center' }}>Status</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedHistory.map((record) => (
                  <TableRow key={record.id}>
                    <TableCell sx={{ fontWeight: 500 }}>{record.book_title}</TableCell>
                    <TableCell><Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}><PersonIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} /><span>{record.borrower_name}</span><Badge variant="outline" sx={{ ml: 0.5 }}>{record.borrower_type}</Badge></Box></TableCell>
                    <TableCell>{fmt(record.borrowed_date)}</TableCell>
                    <TableCell>{fmt(record.due_date)}</TableCell>
                    <TableCell>{fmt(record.returned_date)}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}><Badge variant={statusColors[record.status] || "outline"}>{record.status}</Badge></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}><HistoryIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} /><p>No borrowing records</p></Box>)}
        </CardContent>
      </Card>
    </Box>
  );
}
