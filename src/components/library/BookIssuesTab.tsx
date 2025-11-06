import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { BookOpen, ArrowDownToLine } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { query } from "@/lib/supabase-query";
import { useAuth } from "@/contexts/AuthContext";
import { format } from "date-fns";

export function BookIssuesTab() {
  const { profile } = useAuth();

  const { data: transactions, isLoading } = useQuery({
    queryKey: ["library-transactions", profile?.school_id],
    queryFn: async () => {
      if (!profile?.school_id) return [];

      const result = await query.from("library_transactions")
        .select(`
          id,
          transaction_type,
          issue_date,
          due_date,
          return_date,
          status,
          library_books(id, title, isbn),
          students(id, admission_number, profile_id)
        `)
        .order("issue_date", { ascending: false })
        .limit(100);

      if (result.error) throw result.error;

      // Get student profiles
      const studentIds = result.data?.map((t: unknown) => t.students?.profile_id).filter(Boolean) || [];
      const profilesResult = await query.from("profiles")
        .select("id, full_name")
        .in("id", studentIds);

      const profileMap = new Map(profilesResult.data?.map((p: unknown) => [p.id, p.full_name]) || []);

      return result.data?.map((t: unknown) => ({
        ...t,
        student_name: profileMap.get(t.students?.profile_id) || 'N/A'
      })) || [];
    },
    enabled: !!profile?.school_id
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

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <BookOpen className="h-5 w-5" />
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
                {transactions.map((transaction: unknown) => (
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
