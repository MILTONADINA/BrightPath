/**
 * Librarian Dashboard - Circulation & Overdue Tabs
 */

import AccessTimeIcon from "@mui/icons-material/AccessTime";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import ErrorIcon from "@mui/icons-material/Error";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { format } from "date-fns";
import { LibraryBorrowing } from "@/hooks/queries/useLibrary";
import Box from "@mui/material/Box";

interface CirculationTabProps {
  recentLoans: LibraryBorrowing[] | undefined;
  onReturn: (id: string) => void;
}

export function CirculationTab({ recentLoans, onReturn }: CirculationTabProps) {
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
                  <Box component="p" sx={{ fontWeight: 500 }}>{loan.book?.title || loan.library_books?.title}</Box>
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                    {loan.student?.first_name} {loan.student?.last_name}
                  </Box>
                  <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                    Issued: {format(new Date(loan.borrowed_at || loan.issued_at), "PP")} &bull; Due: {format(new Date(loan.due_date), "PP")}
                  </Box>
                </div>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  {loan.returned_at ? (
                    <Badge variant="secondary">Returned</Badge>
                  ) : new Date(loan.due_date) < new Date() ? (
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
  const getOverdueStatus = (dueDate: string) => {
    const due = new Date(dueDate);
    const today = new Date();
    return Math.floor((today.getTime() - due.getTime()) / (1000 * 60 * 60 * 24));
  };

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
                    <Box component="p" sx={{ fontWeight: 500 }}>{loan.book?.title || loan.library_books?.title}</Box>
                    <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                      {loan.student?.first_name} {loan.student?.last_name}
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
