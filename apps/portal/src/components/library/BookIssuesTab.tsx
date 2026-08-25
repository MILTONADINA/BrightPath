import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import ErrorIcon from "@mui/icons-material/Error";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { fetchLibraryTransactions, type LibraryTransactionWithDetails } from "@/lib/api/library";
import { useTenantConfig } from "@/hooks/useTenantConfig";
import { tenantToday } from "@/lib/date/tenant-day";
import { formatDbDate } from "@/lib/db-calendar-date";
import { Box } from "@mui/material";

export function BookIssuesTab() {
  const { profile } = useAuth();
  const { locale } = useTenantConfig();
  const today = tenantToday(locale.timezone);

  const { data: transactions, isLoading, isError, error } = useQuery({
    queryKey: ["library-transactions", profile?.tenant_id, today],
    // Resolve the tenant day once and carry it through the mapper; otherwise a
    // due-today row can change status at UTC/browser midnight (INV-TIME-001,
    // INV-TIME-003).
    queryFn: () => fetchLibraryTransactions(today),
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
        <CardContent sx={{ pt: 3 }}>
          <Alert variant="destructive">
            <ErrorIcon sx={{ height: 16, width: 16 }} />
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
        <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <MenuBookIcon sx={{ height: 20, width: 20 }} />
          Book Issues &amp; Returns
        </CardTitle>
        <CardDescription>
          Track all book borrowing and return transactions
        </CardDescription>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
            Loading transactions...
          </Box>
        ) : !transactions || transactions.length === 0 ? (
          <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
            No book transactions found
          </Box>
        ) : (
          <Box sx={{ borderRadius: 1, border: 1, borderColor: 'divider' }}>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Book Title</TableHead>
                  <TableHead>Borrower</TableHead>
                  <TableHead>Identifier</TableHead>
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
                    <TableCell sx={{ fontWeight: 500 }}>
                      {transaction.library_books?.title || 'N/A'}
                    </TableCell>
                    <TableCell>{transaction.borrower?.name || 'Identity unavailable'}</TableCell>
                    <TableCell>{transaction.borrower?.identifier || '—'}</TableCell>
                    <TableCell>
                      {transaction.issue_date
                        ? formatDbDate(transaction.issue_date, "MMM d, yyyy")
                        : 'N/A'}
                    </TableCell>
                    <TableCell>
                      {transaction.due_date
                        ? formatDbDate(transaction.due_date, "MMM d, yyyy")
                        : 'N/A'}
                    </TableCell>
                    <TableCell>
                      {transaction.return_date
                        ? formatDbDate(transaction.return_date, "MMM d, yyyy")
                        : '-'}
                    </TableCell>
                    <TableCell>{getStatusBadge(transaction.status)}</TableCell>
                    <TableCell sx={{ textTransform: 'capitalize' }}>{transaction.transaction_type}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Box>
        )}
      </CardContent>
    </Card>
  );
}
