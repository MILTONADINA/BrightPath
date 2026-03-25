/**
 * Borrowing History
 * View library borrowing history
 */

import { useState } from "react";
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
import { format } from "date-fns";
import { useTranslation } from "react-i18next";
import Box from "@mui/material/Box";

interface BorrowRecord { id: string; book_title: string; borrower_name: string; borrower_type: string; borrowed_at: string; due_date: string; returned_at?: string; status: string; }

export default function BorrowingHistory() {
  const { t } = useTranslation('pages');
  const [borrowerType, setBorrowerType] = useState<"student" | "staff" | undefined>();
  const [borrowerId, setBorrowerId] = useState("");
  const [statusFilter, setStatusFilter] = useState<string | undefined>();

  const { data: history, isLoading, error: historyError } = useBorrowingHistory({
    borrowerType,
    borrowerId: borrowerId || undefined,
    status: statusFilter,
  });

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
  const typedHistory = (history || []) as unknown as BorrowRecord[];
  const borrowed = typedHistory.filter(h => h.status === "borrowed");
  const returned = typedHistory.filter(h => h.status === "returned");
  const overdue = typedHistory.filter(h => h.status === "overdue");

  const statusColors: Record<string, string> = { borrowed: "bg-blue-100 text-blue-800", returned: "bg-green-100 text-green-800", overdue: "bg-red-100 text-red-800" };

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
                    <TableCell>{format(new Date(record.borrowed_at), "MMM d, yyyy")}</TableCell>
                    <TableCell>{format(new Date(record.due_date), "MMM d, yyyy")}</TableCell>
                    <TableCell>{record.returned_at ? format(new Date(record.returned_at), "MMM d, yyyy") : "-"}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}><Badge className={statusColors[record.status] || ""}>{record.status}</Badge></TableCell>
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
