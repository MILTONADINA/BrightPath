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
  const typedHistory = (history || []) as unknown as BorrowRecord[];
  const borrowed = typedHistory.filter(h => h.status === "borrowed");
  const returned = typedHistory.filter(h => h.status === "returned");
  const overdue = typedHistory.filter(h => h.status === "overdue");

  const statusColors: Record<string, string> = { borrowed: "bg-blue-100 text-blue-800", returned: "bg-green-100 text-green-800", overdue: "bg-red-100 text-red-800" };

  return (
    <div className="space-y-6">
      <PageHeader title="Borrowing History" description="View library borrowing records" />

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Records</CardTitle>
            <HistoryIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">{typedHistory.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Currently Borrowed</CardTitle>
            <BookIcon className="h-4 w-4 text-orange-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-orange-600">{borrowed.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Returned</CardTitle>
            <BookIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-green-600">{returned.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Overdue</CardTitle>
            <BookIcon className="h-4 w-4 text-red-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-red-600">{overdue.length}</div></CardContent>
        </Card>
      </div>

      <div className="flex gap-4">
        <div className="space-y-2">
          <Label>Borrower Type</Label>
          <Select value={borrowerType || "all"} onValueChange={(v) => setBorrowerType(v === "all" ? undefined : v as "student" | "staff")}>
            <SelectTrigger className="w-[150px]"><SelectValue placeholder="All types" /></SelectTrigger>
            <SelectContent><SelectItem value="all">All Types</SelectItem><SelectItem value="student">Students</SelectItem><SelectItem value="staff">Staff</SelectItem></SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label>Borrower ID</Label>
          <Input value={borrowerId} onChange={(e) => setBorrowerId(e.target.value)} placeholder="Optional..." className="w-[200px]" />
        </div>
        <div className="space-y-2">
          <Label>Status</Label>
          <Select value={statusFilter || "all"} onValueChange={(v) => setStatusFilter(v === "all" ? undefined : v)}>
            <SelectTrigger className="w-[150px]"><SelectValue placeholder="All statuses" /></SelectTrigger>
            <SelectContent><SelectItem value="all">All Statuses</SelectItem><SelectItem value="borrowed">Borrowed</SelectItem><SelectItem value="returned">Returned</SelectItem><SelectItem value="overdue">Overdue</SelectItem></SelectContent>
          </Select>
        </div>
      </div>

      <Card>
        <CardHeader><CardTitle>History</CardTitle><CardDescription>{typedHistory.length} records</CardDescription></CardHeader>
        <CardContent>
          {typedHistory.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Book</TableHead><TableHead>Borrower</TableHead><TableHead>Borrowed</TableHead><TableHead>Due</TableHead><TableHead>Returned</TableHead><TableHead className="text-center">Status</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedHistory.map((record) => (
                  <TableRow key={record.id}>
                    <TableCell className="font-medium">{record.book_title}</TableCell>
                    <TableCell><div className="flex items-center gap-2"><PersonIcon className="h-4 w-4 text-muted-foreground" /><span>{record.borrower_name}</span><Badge variant="outline" className="ml-1">{record.borrower_type}</Badge></div></TableCell>
                    <TableCell>{format(new Date(record.borrowed_at), "MMM d, yyyy")}</TableCell>
                    <TableCell>{format(new Date(record.due_date), "MMM d, yyyy")}</TableCell>
                    <TableCell>{record.returned_at ? format(new Date(record.returned_at), "MMM d, yyyy") : "-"}</TableCell>
                    <TableCell className="text-center"><Badge className={statusColors[record.status] || ""}>{record.status}</Badge></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<div className="text-center py-12 text-muted-foreground"><HistoryIcon className="h-12 w-12 mx-auto mb-4 opacity-20" /><p>No borrowing records</p></div>)}
        </CardContent>
      </Card>
    </div>
  );
}
