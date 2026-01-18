import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import ErrorIcon from "@mui/icons-material/Error";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { format } from "date-fns";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

interface LibraryTransactionWithDetails {
  id: string;
  transaction_type: string;
  issue_date: string;
  due_date: string | null;
  return_date: string | null;
  status: string;
  student_name: string;
  library_books: {
    id: string;
    title: string;
    isbn: string;
  } | null;
  students: {
    id: string;
    admission_number: string;
    profile_id: string;
  } | null;
}

export function BookIssuesTab() {
  const { profile } = useAuth();

  const { data: transactions, isLoading, isError, error } = useQuery({
    queryKey: ["library-transactions", profile?.tenant_id], // Used tenant_id instead of school_id
    queryFn: async () => {
      if (!profile?.tenant_id) return [];

      const { data, error } = await supabase
        .from("library_transactions")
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
        .eq('tenant_id', profile.tenant_id) // Filter by tenant_id
        .order("issue_date", { ascending: false })
        .limit(100);

      if (error) throw error;

      // Type the raw data using defined interface
      interface RawTransaction {
        id: string;
        transaction_type: string;
        issue_date: string;
        due_date: string | null;
        return_date: string | null;
        status: string;
        library_books: { id: string; title: string; isbn: string } | null;
        students: { id: string; admission_number: string; profile_id: string } | null;
      }
      const rawTransactions = data as RawTransaction[];

      // Get student profiles
      const studentIds = rawTransactions.map(t => t.students?.profile_id).filter(Boolean);
      
      let profileMap = new Map<string, string>();
      if (studentIds.length > 0) {
        const { data: profiles } = await supabase
          .from("profiles")
          .select("id, full_name")
          .in("id", studentIds);
          
        if (profiles) {
          profileMap = new Map(profiles.map(p => [p.id, p.full_name]));
        }
      }

      return rawTransactions.map(t => ({
        ...t,
        student_name: t.students?.profile_id ? (profileMap.get(t.students.profile_id) || 'Unknown') : 'N/A'
      })) as LibraryTransactionWithDetails[];
    },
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
                {transactions.map((transaction) => (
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
