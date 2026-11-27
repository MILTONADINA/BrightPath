import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Box } from "@mui/material";
import { formatDbDate } from "@/lib/db-calendar-date";
import { isPastDueDay } from "@/lib/date/tenant-day";

interface Transaction {
  id: string;
  // The NestJS library/borrowings endpoint sends borrowed_date / due_date /
  // returned_date (+ library_books) and NEVER a `status` string. Older callers
  // may still pass a derived `status` + issue_date + nested book/student — keep
  // both shapes optional so this table renders correctly for either.
  status?: string;
  due_date: string;
  issue_date?: string;
  borrowed_date?: string;
  returned_date?: string | null;
  student?: { profile?: { full_name?: string }; admission_number?: string };
  book?: { title?: string };
  library_books?: { title?: string };
  borrower?: { name: string; identifier: string } | null;
}

function getStatusColor(status: string) {
  switch (status) {
    case "active":
    case "issued":
      return "default";
    case "overdue":
      return "destructive";
    case "returned":
      return "secondary";
    default:
      return "outline";
  }
}

// Guard date parsing so a missing/invalid value never crashes the row.
function fmtDate(value?: string | null): string {
  return formatDbDate(value, "PP", "-");
}

// Derive a normalized status from whichever shape the row carries. A row is
// "returned" if it has a returned_date or an explicit returned status; "overdue"
// if it is still out and past due; otherwise "active" (currently issued).
function deriveStatus(
  transaction: Transaction,
  today: string,
): "returned" | "overdue" | "active" {
  const isReturned =
    !!transaction.returned_date || transaction.status === "returned";
  if (isReturned) return "returned";
  // due_date is @db.Date. Resolve `today` once in the parent and carry it into
  // every row so neither the device instant nor a second clock read can change
  // the answer mid-render (INV-TIME-001, INV-TIME-003).
  if (isPastDueDay(transaction.due_date, today)) return "overdue";
  return "active";
}

interface RecentBookIssuesTableProps {
  transactions: Transaction[];
  today: string;
  onReturn?: (id: string) => void;
  isReturning?: boolean;
}

export function RecentBookIssuesTable({
  transactions,
  today,
  onReturn,
  isReturning,
}: RecentBookIssuesTableProps) {
  return (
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
        {transactions.length === 0 ? (
          <TableRow>
            <TableCell colSpan={6} sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
              No book issues yet
            </TableCell>
          </TableRow>
        ) : (
          transactions.map((transaction) => {
            const status = deriveStatus(transaction, today);
            const canReturn = status !== 'returned';
            const title =
              transaction.book?.title || transaction.library_books?.title || 'Unknown';

            return (
              <TableRow key={transaction.id}>
                <TableCell>
                  <div>
                    <Box component="p" sx={{ fontWeight: 500 }}>
                      {transaction.borrower?.name || transaction.student?.profile?.full_name || 'Identity unavailable'}
                    </Box>
                    <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                      {transaction.borrower?.identifier || transaction.student?.admission_number || '—'}
                    </Box>
                  </div>
                </TableCell>
                <TableCell>{title}</TableCell>
                <TableCell>{fmtDate(transaction.issue_date ?? transaction.borrowed_date)}</TableCell>
                <TableCell>{fmtDate(transaction.due_date)}</TableCell>
                <TableCell>
                  <Badge variant={getStatusColor(status)}>{status}</Badge>
                </TableCell>
                <TableCell>
                  {canReturn && onReturn && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => onReturn(transaction.id)}
                      disabled={isReturning}
                    >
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
  );
}
