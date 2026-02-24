import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import ErrorIcon from "@mui/icons-material/Error";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { format } from "date-fns";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { fetchLibraryTransactions, type LibraryTransactionWithDetails } from "@/lib/api/library";

export function BookIssuesTab() {
  const { profile } = useAuth();

  const { data: transactions, isLoading, isError, error } = useQuery({
    queryKey: ["library-transactions", profile?.tenant_id],
    queryFn: () => fetchLibraryTransactions(),
    enabled: !!profile?.tenant_id
  });

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "issued":
        return <Badge variant="default">Issued</Badge>;
      case "returned":
        return <Badge variant="secondary">Returned</Badge>;
      case "overdue":
        return <Badge variant="destructive">Overdue</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  if (isError) {
    return (
      <Card>
        <CardContent className="pt-6">
          <Alert variant="destructive">
            <ErrorIcon className="h-4 w-4" />
            <AlertTitle>Error</AlertTitle>
            <AlertDescription>
              {error instanceof Error ? error.message : "Failed to load library transactions."}
            </AlertDescription>
          </Alert>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <MenuBookIcon className="h-5 w-5" />
          Book Issues & Returns
        </CardTitle>
        <CardDescription>
          Track all book borrowing and return transactions
        </CardDescription>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="text-center py-8 text-muted-foreground">
            Loading transactions...
          </div>
        ) : !transactions || transactions.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            No book transactions found
          </div>
        ) : (
          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Book Title</TableHead>
                  <TableHead>Student</TableHead>
                  <TableHead>Admission No.</TableHead>
                  <TableHead>Issue Date</TableHead>
                  <TableHead>Due Date</TableHead>
                  <TableHead>Return Date</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Type</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {transactions.map((transaction: LibraryTransactionWithDetails) => (
                  <TableRow key={transaction.id}>
                    <TableCell className="font-medium">
                      {transaction.library_books?.title || 'N/A'}
                    </TableCell>
                    <TableCell>{transaction.student_name}</TableCell>
                    <TableCell>{transaction.students?.admission_number || 'N/A'}</TableCell>
                    <TableCell>
                      {transaction.issue_date
                        ? format(new Date(transaction.issue_date), "MMM d, yyyy")
                        : 'N/A'}
                    </TableCell>
                    <TableCell>
                      {transaction.due_date
                        ? format(new Date(transaction.due_date), "MMM d, yyyy")
                        : 'N/A'}
                    </TableCell>
                    <TableCell>
                      {transaction.return_date
                        ? format(new Date(transaction.return_date), "MMM d, yyyy")
                        : '-'}
                    </TableCell>
                    <TableCell>{getStatusBadge(transaction.status)}</TableCell>
                    <TableCell className="capitalize">{transaction.transaction_type}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
