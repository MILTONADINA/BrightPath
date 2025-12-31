import { useState } from "react";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import DescriptionIcon from "@mui/icons-material/Description";
import ErrorIcon from "@mui/icons-material/Error";
import PersonIcon from "@mui/icons-material/Person";
import SearchIcon from "@mui/icons-material/Search";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { format } from "date-fns";
import { useNavigate } from "react-router-dom";
import { z } from "zod";
import { toast } from "sonner";

const searchSchema = z.string()
  .trim()
  .min(2, "Search term must be at least 2 characters")
  .max(100, "Search term must be less than 100 characters");

export function StudentFeeSearch() {
  const [searchTerm, setSearchTerm] = useState("");
  const [activeSearch, setActiveSearch] = useState("");
  const [validationError, setValidationError] = useState<string | null>(null);
  const navigate = useNavigate();

  const { data: students, isLoading: studentsLoading } = useQuery({
    queryKey: ["student-fee-search", activeSearch],
    queryFn: async () => {
      if (!activeSearch) return [];

      const { data, error } = await supabase
        .from("students")
        .select(`
          id,
          admission_number,
          status,
          profiles!inner(
            id,
            full_name,
            email,
            phone
          )
        `)
        .or(`admission_number.ilike.%${activeSearch}%,profiles.full_name.ilike.%${activeSearch}%`)
        .limit(10);

      if (error) throw error;
      return data;
    },
    enabled: activeSearch.length >= 2,
  });

  const { data: studentFees, isLoading: feesLoading } = useQuery({
    queryKey: ["student-fees-summary", students?.[0]?.id],
    queryFn: async () => {
      if (!students || students.length === 0) return null;

      const studentId = students[0].id;

      // Fetch invoices
      const { data: invoices, error: invoicesError } = await supabase
        .from("invoices")
        .select(`
          id,
          invoice_number,
          total_amount,
          paid_amount,
          status,
          due_date,
          created_at,
          terms(name)
        `)
        .eq("student_id", studentId)
        .order("created_at", { ascending: false });

      if (invoicesError) throw invoicesError;

      // Fetch payments
      const invoiceIds = (invoices || []).map(i => i.id);
      const { data: payments, error: paymentsError } = invoiceIds.length > 0
        ? await supabase
            .from("payments")
            .select(`
              id,
              amount,
              method,
              status,
              payment_reference,
              paid_at,
              created_at
            `)
            .in("invoice_id", invoiceIds)
            .order("created_at", { ascending: false })
        : { data: [], error: null };

      if (paymentsError) throw paymentsError;

      // Calculate totals
      const totalInvoiced = invoices?.reduce((sum, inv) => sum + Number(inv.total_amount), 0) || 0;
      const totalPaid = invoices?.reduce((sum, inv) => sum + Number(inv.paid_amount || 0), 0) || 0;
      const totalBalance = totalInvoiced - totalPaid;

      return {
        invoices: invoices || [],
        payments: payments || [],
        summary: {
          totalInvoiced,
          totalPaid,
          totalBalance,
          invoiceCount: invoices?.length || 0,
          paidCount: invoices?.filter(i => i.status === "paid").length || 0,
          pendingCount: invoices?.filter(i => i.status === "pending").length || 0,
        },
      };
    },
    enabled: students && students.length > 0,
  });

  const handleSearch = () => {
    setValidationError(null);
    
    try {
      const validated = searchSchema.parse(searchTerm);
      setActiveSearch(validated);
    } catch (error) {
      if (error instanceof z.ZodError) {
        setValidationError(error.errors[0].message);
        toast.error(error.errors[0].message);
      }
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      handleSearch();
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "paid":
        return "default";
      case "pending":
        return "secondary";
      case "overdue":
        return "destructive";
      default:
        return "secondary";
    }
  };

  return (
    <div className="space-y-6">
      {/* Search Section */}
      <Card>
        <CardHeader className="p-6 sm:p-5 md:p-6">
          <CardTitle className="flex items-center gap-3 sm:gap-2 text-2xl sm:text-xl md:text-lg">
            <SearchIcon className="h-7 w-7 sm:h-6 sm:w-6 md:h-5 md:w-5" />
            Search Student Fee Profile
          </CardTitle>
          <CardDescription className="text-lg sm:text-base md:text-sm mt-2 sm:mt-1">
            Search by student name or admission number to view their fee details
          </CardDescription>
        </CardHeader>
        <CardContent className="p-6 sm:p-5 md:p-6">
          <div className="flex flex-col sm:flex-row gap-3 sm:gap-2">
            <div className="flex-1">
              <Input
                placeholder="Enter student name or admission number..."
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  setValidationError(null);
                }}
                onKeyPress={handleKeyPress}
                maxLength={100}
                className={`min-h-[56px] sm:min-h-[48px] md:min-h-[40px] text-lg sm:text-base md:text-sm ${validationError ? "border-destructive" : ""}`}
              />
              {validationError && (
                <p className="text-base sm:text-sm md:text-sm text-destructive mt-2 sm:mt-1">{validationError}</p>
              )}
            </div>
            <Button onClick={handleSearch} disabled={searchTerm.length < 2} className="w-full sm:w-auto min-h-[56px] sm:min-h-[48px] md:min-h-[40px] text-lg sm:text-base md:text-sm touch-manipulation">
              <SearchIcon className="h-6 w-6 sm:h-5 sm:w-5 md:h-4 md:w-4 mr-3 sm:mr-2" />
              Search
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Results Section */}
      {activeSearch && (
        <>
          {/* Student List */}
          {studentsLoading ? (
            <Card>
              <CardContent className="flex items-center justify-center py-8">
                <LoadingSpinner />
              </CardContent>
            </Card>
          ) : students && students.length > 0 ? (
            <>
              {/* Student Info */}
              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center">
                        <PersonIcon className="h-6 w-6 text-primary" />
                      </div>
                      <div>
                        <CardTitle>{students[0].profiles?.full_name}</CardTitle>
                        <CardDescription>
                          Admission No: {students[0].admission_number}
                          {students[0].profiles?.email && ` • ${students[0].profiles.email}`}
                        </CardDescription>
                      </div>
                    </div>
                    <Button
                      variant="outline"
                      onClick={() => navigate(`/students/${students[0].id}`)}
                    >
                      View Full Profile
                    </Button>
                  </div>
                </CardHeader>
              </Card>

              {/* Fee Summary */}
              {feesLoading ? (
                <Card>
                  <CardContent className="flex items-center justify-center py-8">
                    <LoadingSpinner />
                  </CardContent>
                </Card>
              ) : studentFees ? (
                <>
                  <div className="grid gap-4 md:grid-cols-4">
                    <Card>
                      <CardHeader className="pb-2">
                        <p className="text-sm text-muted-foreground flex items-center gap-2">
                          <DescriptionIcon className="h-4 w-4" />
                          Total Invoiced
                        </p>
                      </CardHeader>
                      <CardContent>
                        <p className="text-2xl font-bold">
                          KES {studentFees.summary.totalInvoiced.toLocaleString()}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {studentFees.summary.invoiceCount} invoice(s)
                        </p>
                      </CardContent>
                    </Card>
                    <Card>
                      <CardHeader className="pb-2">
                        <p className="text-sm text-muted-foreground flex items-center gap-2">
                          <AttachMoneyIcon className="h-4 w-4" />
                          Total Paid
                        </p>
                      </CardHeader>
                      <CardContent>
                        <p className="text-2xl font-bold text-success">
                          KES {studentFees.summary.totalPaid.toLocaleString()}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {studentFees.summary.paidCount} paid
                        </p>
                      </CardContent>
                    </Card>
                    <Card>
                      <CardHeader className="pb-2">
                        <p className="text-sm text-muted-foreground flex items-center gap-2">
                          <ErrorIcon className="h-4 w-4" />
                          Balance Due
                        </p>
                      </CardHeader>
                      <CardContent>
                        <p className="text-2xl font-bold text-destructive">
                          KES {studentFees.summary.totalBalance.toLocaleString()}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {studentFees.summary.pendingCount} pending
                        </p>
                      </CardContent>
                    </Card>
                    <Card>
                      <CardHeader className="pb-2">
                        <p className="text-sm text-muted-foreground">Payment Rate</p>
                      </CardHeader>
                      <CardContent>
                        <p className="text-2xl font-bold">
                          {studentFees.summary.totalInvoiced > 0
                            ? Math.round(
                                (studentFees.summary.totalPaid / studentFees.summary.totalInvoiced) *
                                  100
                              )
                            : 0}
                          %
                        </p>
                        <p className="text-xs text-muted-foreground">Completion rate</p>
                      </CardContent>
                    </Card>
                  </div>

                  {/* Invoices Table */}
                  <Card>
                    <CardHeader>
                      <CardTitle>Invoices</CardTitle>
                    </CardHeader>
                    <CardContent>
                      {studentFees.invoices.length === 0 ? (
                        <p className="text-center text-muted-foreground py-8">
                          No invoices found for this student
                        </p>
                      ) : (
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead>Invoice #</TableHead>
                              <TableHead>Term</TableHead>
                              <TableHead>Total</TableHead>
                              <TableHead>Paid</TableHead>
                              <TableHead>Balance</TableHead>
                              <TableHead>Status</TableHead>
                              <TableHead>Due Date</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {studentFees.invoices.map((invoice) => {
                              const balance =
                                Number(invoice.total_amount) - Number(invoice.paid_amount || 0);
                              return (
                                <TableRow
                                  key={invoice.id}
                                  className="cursor-pointer hover:bg-accent"
                                  onClick={() => navigate(`/fees/invoice/${invoice.id}`)}
                                >
                                  <TableCell className="font-medium">
                                    {invoice.invoice_number}
                                  </TableCell>
                                  <TableCell>{invoice.terms?.name || "N/A"}</TableCell>
                                  <TableCell>
                                    KES {Number(invoice.total_amount).toLocaleString()}
                                  </TableCell>
                                  <TableCell className="text-success">
                                    KES {Number(invoice.paid_amount || 0).toLocaleString()}
                                  </TableCell>
                                  <TableCell
                                    className={
                                      balance > 0 ? "text-destructive font-medium" : "text-success"
                                    }
                                  >
                                    KES {balance.toLocaleString()}
                                  </TableCell>
                                  <TableCell>
                                    <Badge variant={getStatusColor(invoice.status)}>
                                      {invoice.status}
                                    </Badge>
                                  </TableCell>
                                  <TableCell>
                                    {invoice.due_date
                                      ? format(new Date(invoice.due_date), "MMM d, yyyy")
                                      : "N/A"}
                                  </TableCell>
                                </TableRow>
                              );
                            })}
                          </TableBody>
                        </Table>
                      )}
                    </CardContent>
                  </Card>

                  {/* Recent Payments */}
                  {studentFees.payments.length > 0 && (
                    <Card>
                      <CardHeader>
                        <CardTitle>Recent Payments</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead>Reference</TableHead>
                              <TableHead>Amount</TableHead>
                              <TableHead>Method</TableHead>
                              <TableHead>Status</TableHead>
                              <TableHead>Date</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {studentFees.payments.slice(0, 5).map((payment) => (
                              <TableRow key={payment.id}>
                                <TableCell className="font-medium">
                                  {payment.payment_reference}
                                </TableCell>
                                <TableCell className="text-success font-medium">
                                  KES {Number(payment.amount).toLocaleString()}
                                </TableCell>
                                <TableCell className="capitalize">{payment.method}</TableCell>
                                <TableCell>
                                  <Badge variant={getStatusColor(payment.status)}>
                                    {payment.status}
                                  </Badge>
                                </TableCell>
                                <TableCell>
                                  {payment.paid_at
                                    ? format(new Date(payment.paid_at), "MMM d, yyyy")
                                    : format(new Date(payment.created_at), "MMM d, yyyy")}
                                </TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      </CardContent>
                    </Card>
                  )}
                </>
              ) : (
                <Alert>
                  <ErrorIcon className="h-4 w-4" />
                  <AlertDescription>No fee information found for this student</AlertDescription>
                </Alert>
              )}
            </>
          ) : (
            <Alert>
              <ErrorIcon className="h-4 w-4" />
              <AlertDescription>
                No students found matching "{activeSearch}". Try a different search term.
              </AlertDescription>
            </Alert>
          )}
        </>
      )}
    </div>
  );
}
