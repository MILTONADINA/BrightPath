import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import MailIcon from "@mui/icons-material/Mail";
import WarningIcon from "@mui/icons-material/Warning";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { format, differenceInDays } from "date-fns";
import { toast } from "sonner";

export function OverdueBooksTab() {
  const { profile } = useAuth();

  const { data: overdueBooks, isLoading } = useQuery({
    queryKey: ["overdue-books", profile?.school_id],
    queryFn: async () => {
      if (!profile?.school_id) return [];

      const today = new Date().toISOString();

      const { data: transactions, error } = await supabase
        .from("library_transactions")
        .select(`
          id,
          due_date,
          issue_date,
          library_books(id, title, isbn),
          students(id, admission_number, profile_id)
        `)
        .eq("status", "issued")
        .lt("due_date", today)
        .order("due_date", { ascending: true });

      if (error) throw error;

      // Get student profiles
      const studentIds = transactions?.map((t: unknown) => t.students?.profile_id).filter(Boolean) || [];
      const { data: profiles } = await supabase
        .from("profiles")
        .select("id, full_name, email, phone")
        .in("id", studentIds);

      const profileMap = new Map(profiles?.map((p: unknown) => [p.id, p]) || []);

      return transactions?.map((t: unknown) => {
        const studentProfile: unknown = profileMap.get(t.students?.profile_id) || {};
        const daysOverdue = differenceInDays(new Date(), new Date(t.due_date));

        return {
          ...t,
          student_name: studentProfile.full_name || 'N/A',
          student_email: studentProfile.email,
          student_phone: studentProfile.phone,
          days_overdue: daysOverdue
        };
      }) || [];
    },
    enabled: !!profile?.school_id
  });

  const handleSendReminder = (transaction: unknown) => {
    toast.success(`Reminder sent to ${transaction.student_name}`);
    // In production, this would trigger an actual email/SMS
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
              No overdue books found - Great job! 🎉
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
                  {overdueBooks.map((transaction: unknown) => (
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
                  {overdueBooks.filter((b: unknown) => b.days_overdue > 14).length}
                </div>
                <p className="text-xs text-muted-foreground">Critical (14+ days)</p>
              </div>
              <div>
                <div className="text-2xl font-bold text-warning">
                  {overdueBooks.filter((b: unknown) => b.days_overdue > 7 && b.days_overdue <= 14).length}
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
