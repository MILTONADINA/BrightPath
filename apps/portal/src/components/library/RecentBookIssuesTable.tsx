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
import { format } from "date-fns";
import { Box } from "@mui/material";

interface Transaction {
  id: string;
  status: string;
  due_date: string;
  issue_date: string;
  student?: { profile?: { full_name?: string }; admission_number?: string };
  book?: { title?: string };
}

function getStatusColor(status: string) {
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
}

export function RecentBookIssuesTable({ transactions }: { transactions: Transaction[] }) {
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
  );
}
