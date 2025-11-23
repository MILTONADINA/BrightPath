import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { BookOpen, Users, AlertCircle } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

// Type definitions for library data
interface LibraryBook {
  id: string;
  status: 'available' | 'issued' | 'maintenance' | 'lost';
}

interface LibraryTransaction {
  id: string;
  status: 'issued' | 'returned' | 'overdue';
  due_date: string;
  student_id: string;
}

export function LibraryStatisticsTab() {
  const { profile } = useAuth();

  const { data: stats, isLoading } = useQuery({
    queryKey: ["library-stats", profile?.school_id],
    queryFn: async () => {
      if (!profile?.school_id) return null;

      // Get total books
      const { data: books } = await supabase
        .from("library_books")
        .select("id")
        .eq("school_id", profile.school_id);

      const typedBooks = (books || []) as LibraryBook[];
      const totalBooks = typedBooks.length;
      
      // Count issued books from transactions
      const { data: issuedTransactions } = await supabase
        .from("library_transactions")
        .select("id")
        .eq("school_id", profile.school_id)
        .eq("status", "issued");
      
      const issuedBooks = issuedTransactions?.length || 0;
      const availableBooks = totalBooks - issuedBooks;

      // Get transactions stats - MUST filter by school_id for security
      const { data: transactions } = await supabase
        .from("library_transactions")
        .select("id, status, due_date, student_id")
        .eq("school_id", profile.school_id)
        .order("issue_date", { ascending: false })
        .limit(1000);

      const typedTransactions = (transactions || []) as LibraryTransaction[];
      const totalTransactions = typedTransactions.length;
      const activeIssues = typedTransactions.filter((t) => t.status === 'issued').length;

      const today = new Date().toISOString();
      const overdueBooks = typedTransactions.filter(
        (t) => t.status === 'issued' && t.due_date < today
      ).length;

      // Get unique borrowers
      const uniqueBorrowers = new Set(
        typedTransactions
          .filter((t) => t.status === 'issued')
          .map((t) => t.student_id)
      ).size;

      // Calculate circulation rate (issues per book)
      const circulationRate = totalBooks > 0 ? (totalTransactions / totalBooks).toFixed(2) : '0.00';

      return {
        totalBooks,
        availableBooks,
        issuedBooks,
        totalTransactions,
        activeIssues,
        overdueBooks,
        uniqueBorrowers,
        circulationRate
      };
    },
    enabled: !!profile?.school_id
  });

  if (isLoading) {
    return (
      <div className="text-center py-12">
        <p className="text-muted-foreground">Loading statistics...</p>
      </div>
    );
  }

  if (!stats) {
    return (
      <div className="text-center py-12">
        <p className="text-muted-foreground">No statistics available</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold">Library Statistics</h2>
        <p className="text-muted-foreground">
          Overview of library usage and performance metrics
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm font-medium">Total Books</CardTitle>
              <BookOpen className="h-4 w-4 text-muted-foreground" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.totalBooks}</div>
            <p className="text-xs text-muted-foreground mt-1">
              In collection
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm font-medium">Available Books</CardTitle>
              <BookOpen className="h-4 w-4 text-success" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-success">{stats.availableBooks}</div>
            <p className="text-xs text-muted-foreground mt-1">
              Ready to borrow
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm font-medium">Currently Issued</CardTitle>
              <BookOpen className="h-4 w-4 text-primary" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.issuedBooks}</div>
            <p className="text-xs text-muted-foreground mt-1">
              Out on loan
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm font-medium">Overdue Books</CardTitle>
              <AlertCircle className="h-4 w-4 text-destructive" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-destructive">{stats.overdueBooks}</div>
            <p className="text-xs text-muted-foreground mt-1">
              Need attention
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Transaction Metrics</CardTitle>
            <CardDescription>Library activity and usage patterns</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">Total Transactions</span>
              <span className="text-2xl font-bold">{stats.totalTransactions}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">Active Issues</span>
              <span className="text-2xl font-bold">{stats.activeIssues}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">Circulation Rate</span>
              <span className="text-2xl font-bold">{stats.circulationRate}</span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="h-5 w-5" />
              Reader Engagement
            </CardTitle>
            <CardDescription>Student participation in library</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">Active Borrowers</span>
              <span className="text-2xl font-bold">{stats.uniqueBorrowers}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">Utilization Rate</span>
              <span className="text-2xl font-bold">
                {stats.totalBooks > 0
                  ? `${((stats.issuedBooks / stats.totalBooks) * 100).toFixed(1)}%`
                  : '0%'}
              </span>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
