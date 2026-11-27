import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import MailIcon from "@mui/icons-material/Mail";
import WarningIcon from "@mui/icons-material/Warning";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { fetchOverdueBooksList, type OverdueBookEntry } from "@/lib/api/library";
import { useTenantConfig } from "@/hooks/useTenantConfig";
import { Box } from "@mui/material";
import { formatDbDate } from "@/lib/db-calendar-date";
import { tenantToday } from "@/lib/date/tenant-day";
import { ErrorState } from "@/components/shared/ErrorState";

// No backend route sends overdue-book reminders yet; the control is disabled
// (honest "coming soon") instead of toasting a false "Reminder sent" success.
const REMINDER_AVAILABLE = false;

export function OverdueBooksTab() {
  const { profile } = useAuth();
  const { locale } = useTenantConfig();
  // R121-35 / INV-TIME-001: the plain API mapper cannot discover the tenant
  // zone; pass the resolved tenant day explicitly and partition its cache by it.
  const today = tenantToday(locale?.timezone);

  const { data: overdueBooks, isLoading, error, refetch } = useQuery({
    queryKey: ["overdue-books", profile?.tenant_id, today],
    queryFn: () => fetchOverdueBooksList(today),
    enabled: !!profile?.tenant_id
  });

  const getSeverityBadge = (daysOverdue: number) => {
    if (daysOverdue > 14) {
      return <Badge variant="destructive">Critical ({daysOverdue}d)</Badge>;
    } else if (daysOverdue > 7) {
      return <Badge variant="destructive">Urgent ({daysOverdue}d)</Badge>;
    } else {
      return <Badge variant="outline">Overdue ({daysOverdue}d)</Badge>;
    }
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Card>
        <CardHeader>
          <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <WarningIcon sx={{ height: 20, width: 20, color: 'error.main' }} />
            Overdue Books
          </CardTitle>
          <CardDescription>
            Books that have passed their due date and need to be returned
          </CardDescription>
        </CardHeader>
        <CardContent>
          {!profile?.tenant_id ? (
            <ErrorState
              title="School context unavailable"
              message="Select or restore a school context before reading overdue loans."
            />
          ) : isLoading ? (
            <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
              Loading overdue books...
            </Box>
          ) : error ? (
            <ErrorState
              error={error}
              title="Failed to load overdue books"
              retry={() => void refetch()}
            />
          ) : !overdueBooks || overdueBooks.length === 0 ? (
            <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
              No overdue books found - Great job!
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
                    <TableHead>Status</TableHead>
                    <TableHead>Contact</TableHead>
                    <TableHead sx={{ textAlign: 'right' }}>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {overdueBooks.map((transaction: OverdueBookEntry) => (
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
                      <TableCell>{getSeverityBadge(transaction.days_overdue)}</TableCell>
                      <TableCell>
                        <Box sx={{ fontSize: '0.75rem' }}>
                          {transaction.student_email && (
                            <Box sx={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '150px' }}>{transaction.student_email}</Box>
                          )}
                          {transaction.student_phone && (
                            <Box>{transaction.student_phone}</Box>
                          )}
                          {!transaction.student_email && !transaction.student_phone && '—'}
                        </Box>
                      </TableCell>
                      <TableCell sx={{ textAlign: 'right' }}>
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={!REMINDER_AVAILABLE}
                          title={REMINDER_AVAILABLE ? undefined : "Reminders coming soon"}
                          aria-label={REMINDER_AVAILABLE ? "Send reminder" : "Send reminder (coming soon)"}
                        >
                          <MailIcon sx={{ mr: 0.5, height: 12, width: 12 }} />
                          Remind
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Box>
          )}
        </CardContent>
      </Card>

      {!!profile?.tenant_id && !isLoading && !error && overdueBooks && (
        <Card>
          <CardHeader>
            <CardTitle>Summary</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { md: 'repeat(3, 1fr)' } }}>
              <Box>
                <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{overdueBooks.length}</Box>
                <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Total Overdue</Box>
              </Box>
              <Box>
                <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'error.main' }}>
                  {overdueBooks.filter((b: OverdueBookEntry) => b.days_overdue > 14).length}
                </Box>
                <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Critical (14+ days)</Box>
              </Box>
              <Box>
                <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'warning.main' }}>
                  {overdueBooks.filter((b: OverdueBookEntry) => b.days_overdue > 7 && b.days_overdue <= 14).length}
                </Box>
                <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Urgent (7-14 days)</Box>
              </Box>
            </Box>
          </CardContent>
        </Card>
      )}
    </Box>
  );
}
