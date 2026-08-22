/**
 * Librarian Dashboard - Circulation & Overdue Tabs
 */

import AccessTimeIcon from "@mui/icons-material/AccessTime";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import ErrorIcon from "@mui/icons-material/Error";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { LibraryBorrowing } from "@/hooks/queries/useLibrary";
import { formatCalendarDate } from "@/lib/format-calendar-date";
import { calendarDayDistance, isPastDueDay, tenantToday } from "@/lib/date/tenant-day";
import { useTenantConfig } from "@/hooks/useTenantConfig";
import Box from "@mui/material/Box";

// Defensive date render: the backend only sends borrowed_date / due_date /
// returned_date, all @db.Date calendar dates. formatCalendarDate reads them
// literally (no timezone shift) and falls back to an em dash, so a
// missing/invalid date can never crash the dashboard.
function fmtDate(value?: string | null): string {
  return formatCalendarDate(value, "PP");
}

// Overdue matches the backend rule (`due_date: { lt: startOfToday }`): a book
// due TODAY is not overdue. A missing/invalid due_date is treated as
// not-overdue rather than producing an Invalid Date comparison.
function isOverdue(dueDate: string | null | undefined, today: string): boolean {
  return isPastDueDay(dueDate, today);
}

// The backend does not include a borrower/student record on borrowing rows, so
// render a humanized borrower-type label instead of empty/undefined cells.
function borrowerLabel(loan: LibraryBorrowing): string {
  if (loan.borrower_type === "staff") return "Staff member";
  if (loan.borrower_type === "student") return "Student";
  return "Borrower";
}

interface CirculationTabProps {
  recentLoans: LibraryBorrowing[] | undefined;
  onReturn: (id: string) => void;
}

export function CirculationTab({ recentLoans, onReturn }: CirculationTabProps) {
  const { locale } = useTenantConfig();
  const today = tenantToday(locale?.timezone);
  return (
    <Card>
      <CardHeader>
        <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <AccessTimeIcon sx={{ height: 20, width: 20 }} />
          Recent Loans
        </CardTitle>
        <CardDescription>Active and recently processed loans</CardDescription>
      </CardHeader>
      <CardContent>
        {recentLoans && recentLoans.length > 0 ? (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
            {recentLoans.map((loan: LibraryBorrowing) => (
              <Box
                key={loan.id} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 2, border: 1, borderColor: 'divider', borderRadius: '8px' }}>
                <div>
                  <Box component="p" sx={{ fontWeight: 500 }}>{loan.library_books?.title || "Untitled book"}</Box>
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                    {borrowerLabel(loan)}
                  </Box>
                  <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                    Issued: {fmtDate(loan.borrowed_date)} &bull; Due: {fmtDate(loan.due_date)}
                  </Box>
                </div>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  {loan.returned_date || loan.status === 'returned' ? (
                    <Badge variant="secondary">Returned</Badge>
                  ) : isOverdue(loan.due_date, today) ? (
                    <>
                      <Badge variant="destructive">Overdue</Badge>
                      <Button size="sm" onClick={() => onReturn(loan.id)}>
                        <CheckCircleIcon sx={{ height: 16, width: 16, mr: 0.5 }} />
                        Return
                      </Button>
                    </>
                  ) : (
                    <>
                      <Badge>Active</Badge>
                      <Button size="sm" variant="outline" onClick={() => onReturn(loan.id)}>
                        Return
                      </Button>
                    </>
                  )}
                </Box>
              </Box>
            ))}
          </Box>
        ) : (
          <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
            <AccessTimeIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 1, opacity: 0.5 }} />
            <p>No loan records found</p>
          </Box>
        )}
      </CardContent>
    </Card>
  );
}

interface OverdueTabProps {
  overdueLoans: LibraryBorrowing[] | undefined;
  onReturn: (id: string) => void;
}

export function OverdueTab({ overdueLoans, onReturn }: OverdueTabProps) {
  const { locale } = useTenantConfig();
  const today = tenantToday(locale?.timezone);
  // Whole calendar days past the @db.Date due date — counting elapsed
  // milliseconds/browser-local midnights disagreed with the tenant (INV-TIME-001).
  const getOverdueStatus = (dueDate?: string | null) =>
    Math.max(0, calendarDayDistance(dueDate, today));

  return (
    <Card>
      <CardHeader>
        <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <ErrorIcon sx={{ height: 20, width: 20, color: 'error.main' }} />
          Overdue Items
        </CardTitle>
        <CardDescription>Items past their due date</CardDescription>
      </CardHeader>
      <CardContent>
        {overdueLoans && overdueLoans.length > 0 ? (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
            {overdueLoans.map((loan: LibraryBorrowing) => {
              const daysOverdue = getOverdueStatus(loan.due_date);
              return (
                <Box
                  key={loan.id} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 2, border: 1, borderColor: 'red.200', borderRadius: '8px', bgcolor: 'red.50' }}>
                  <div>
                    <Box component="p" sx={{ fontWeight: 500 }}>{loan.library_books?.title || "Untitled book"}</Box>
                    <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                      {borrowerLabel(loan)}
                    </Box>
                    <Box component="p" sx={{ fontSize: '0.75rem', color: 'error.main', fontWeight: 500 }}>
                      {daysOverdue} day{daysOverdue !== 1 ? "s" : ""} overdue
                    </Box>
                  </div>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <Button size="sm" variant="outline" disabled title="Overdue reminders coming soon" aria-label="Send Reminder (coming soon)">
                      Send Reminder
                    </Button>
                    <Button size="sm" onClick={() => onReturn(loan.id)}>
                      Mark Returned
                    </Button>
                  </Box>
                </Box>
              );
            })}
          </Box>
        ) : (
          <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
            <CheckCircleIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 1, color: 'success.main' }} />
            <Box component="p" sx={{ fontWeight: 500 }}>No overdue items</Box>
            <Box component="p" sx={{ fontSize: '0.875rem' }}>All borrowed items are within their due dates</Box>
          </Box>
        )}
      </CardContent>
    </Card>
  );
}
