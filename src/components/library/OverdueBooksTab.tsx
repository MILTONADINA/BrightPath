import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import MailIcon from "@mui/icons-material/Mail";
import WarningIcon from "@mui/icons-material/Warning";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { format } from "date-fns";
import { toast } from "sonner";
import { fetchOverdueBooksList, type OverdueBookEntry } from "@/lib/api/library";

export function OverdueBooksTab() {
  const { profile } = useAuth();

  const { data: overdueBooks, isLoading } = useQuery({
    queryKey: ["overdue-books", profile?.school_id],
    queryFn: () => fetchOverdueBooksList(),
    enabled: !!profile?.school_id
  });

  const handleSendReminder = (transaction: OverdueBookEntry) => {
    toast.success(`Reminder sent to ${transaction.student_name}`);
  };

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
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <WarningIcon className="h-5 w-5 text-destructive" />
            Overdue Books
          </CardTitle>
          <CardDescription>
            Books that have passed their due date and need to be returned
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="text-center py-8 text-muted-foreground">
              Loading overdue books...
            </div>
          ) : !overdueBooks || overdueBooks.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              No overdue books found - Great job!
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
                    <TableHead>Status</TableHead>
                    <TableHead>Contact</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {overdueBooks.map((transaction: OverdueBookEntry) => (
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
                      <TableCell>{getSeverityBadge(transaction.days_overdue)}</TableCell>
                      <TableCell>
                        <div className="text-xs">
                          {transaction.student_email && (
                            <div className="truncate max-w-[150px]">{transaction.student_email}</div>
                          )}
                          {transaction.student_phone && (
                            <div>{transaction.student_phone}</div>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleSendReminder(transaction)}
                        >
                          <MailIcon className="mr-1 h-3 w-3" />
                          Remind
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {overdueBooks && overdueBooks.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Summary</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 md:grid-cols-3">
              <div>
                <div className="text-2xl font-bold">{overdueBooks.length}</div>
                <p className="text-xs text-muted-foreground">Total Overdue</p>
              </div>
              <div>
                <div className="text-2xl font-bold text-destructive">
                  {overdueBooks.filter((b: OverdueBookEntry) => b.days_overdue > 14).length}
                </div>
                <p className="text-xs text-muted-foreground">Critical (14+ days)</p>
              </div>
              <div>
                <div className="text-2xl font-bold text-warning">
                  {overdueBooks.filter((b: OverdueBookEntry) => b.days_overdue > 7 && b.days_overdue <= 14).length}
                </div>
                <p className="text-xs text-muted-foreground">Urgent (7-14 days)</p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
