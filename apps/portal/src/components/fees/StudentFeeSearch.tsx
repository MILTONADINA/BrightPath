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
import {
  searchStudentsForFees,
  fetchStudentFeeInvoices,
  fetchPaymentsByInvoiceIds,
} from "@/lib/api/financial";
import { useQuery } from "@tanstack/react-query";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { format } from "date-fns";
import { useNavigate } from "react-router-dom";
import { z } from "zod";
import { toast } from "sonner";
import { Box } from "@mui/material";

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
    queryFn: () => searchStudentsForFees(activeSearch),
    enabled: activeSearch.length >= 2,
  });

  const { data: studentFees, isLoading: feesLoading } = useQuery({
    queryKey: ["student-fees-summary", students?.[0]?.id],
    queryFn: async () => {
      if (!students || students.length === 0) return null;

      const studentId = students[0].id;

      // Fetch invoices via API
      const invoices = await fetchStudentFeeInvoices(studentId) as Array<{
        id: string;
        invoice_number: string;
        total_amount: number;
        paid_amount: number;
        status: string;
        due_date: string;
        created_at: string;
        terms?: { name: string } | null;
      }>;

      // Fetch payments via API
      const invoiceIds = (invoices || []).map(i => i.id);
      const payments = invoiceIds.length > 0
        ? await fetchPaymentsByInvoiceIds(invoiceIds) as Array<{
            id: string;
            amount: number;
            method: string;
            status: string;
            payment_reference: string;
            paid_at: string;
            created_at: string;
          }>
        : [];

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
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      {/* Search Section */}
      <Card>
        <CardHeader sx={{ p: { md: 3 } }}>
          <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: { sm: 1 }, fontSize: { md: '1.125rem' } }}>
            <SearchIcon sx={{ height: { md: 20 }, width: { md: 20 } }} />
            Search Student Fee Profile
          </CardTitle>
          <CardDescription sx={{ fontSize: { md: '0.875rem' }, mt: { sm: 0.5 } }}>
            Search by student name or admission number to view their fee details
          </CardDescription>
        </CardHeader>
        <CardContent sx={{ p: { md: 3 } }}>
          <Box sx={{ display: 'flex', flexDirection: { sm: 'row' }, gap: { sm: 1 } }}>
            <Box sx={{ flex: 1 }}>
              <Input
                placeholder="Enter student name or admission number..."
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  setValidationError(null);
                }}
                onKeyPress={handleKeyPress}
                maxLength={100}
                sx={{ minHeight: { xs: '56px', sm: '48px', md: '40px' }, fontSize: { xs: '1.125rem', sm: '1rem', md: '0.875rem' }, ...(validationError ? { borderColor: 'error.main' } : {}) }}
              />
              {validationError && (
                <Box component="p" sx={{ fontSize: { md: '0.875rem' }, color: 'error.main', mt: { sm: 0.5 } }}>{validationError}</Box>
              )}
            </Box>
            <Button onClick={handleSearch} disabled={searchTerm.length < 2} sx={{ width: { sm: 'auto' }, minHeight: { md: '40px' }, fontSize: { md: '0.875rem' } }}>
              <SearchIcon sx={{ height: { md: 16 }, width: { md: 16 }, mr: { sm: 1 } }} />
              Search
            </Button>
          </Box>
        </CardContent>
      </Card>

      {/* Results Section */}
      {activeSearch && (
        <>
          {/* Student List */}
          {studentsLoading ? (
            <Card>
              <CardContent sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', py: 4 }}>
                <LoadingSpinner />
              </CardContent>
            </Card>
          ) : students && students.length > 0 ? (
            <>
              {/* Student Info */}
              <Card>
                <CardHeader>
                  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                      <Box sx={{ height: 48, width: 48, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', bgcolor: 'primary.50' }}>
                        <PersonIcon sx={{ height: 24, width: 24, color: 'primary.main' }} />
                      </Box>
                      <div>
                        <CardTitle>{students[0].profiles?.full_name}</CardTitle>
                        <CardDescription>
                          Admission No: {students[0].admission_number}
                          {students[0].profiles?.email && ` • ${students[0].profiles.email}`}
                        </CardDescription>
                      </div>
                    </Box>
                    <Button
                      variant="outline"
                      onClick={() => navigate(`/students/${students[0].id}`)}
                    >
                      View Full Profile
                    </Button>
                  </Box>
                </CardHeader>
              </Card>

              {/* Fee Summary */}
              {feesLoading ? (
                <Card>
                  <CardContent sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', py: 4 }}>
                    <LoadingSpinner />
                  </CardContent>
                </Card>
              ) : studentFees ? (
                <>
                  <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { md: 'repeat(4, 1fr)' } }}>
                    <Card>
                      <CardHeader sx={{ pb: 1 }}>
                        <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', display: 'flex', alignItems: 'center', gap: 1 }}>
                          <DescriptionIcon sx={{ height: 16, width: 16 }} />
                          Total Invoiced
                        </Box>
                      </CardHeader>
                      <CardContent>
                        <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
                          KES {studentFees.summary.totalInvoiced.toLocaleString()}
                        </Box>
                        <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                          {studentFees.summary.invoiceCount} invoice(s)
                        </Box>
                      </CardContent>
                    </Card>
                    <Card>
                      <CardHeader sx={{ pb: 1 }}>
                        <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', display: 'flex', alignItems: 'center', gap: 1 }}>
                          <AttachMoneyIcon sx={{ height: 16, width: 16 }} />
                          Total Paid
                        </Box>
                      </CardHeader>
                      <CardContent>
                        <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'success.main' }}>
                          KES {studentFees.summary.totalPaid.toLocaleString()}
                        </Box>
                        <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                          {studentFees.summary.paidCount} paid
                        </Box>
                      </CardContent>
                    </Card>
                    <Card>
                      <CardHeader sx={{ pb: 1 }}>
                        <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', display: 'flex', alignItems: 'center', gap: 1 }}>
                          <ErrorIcon sx={{ height: 16, width: 16 }} />
                          Balance Due
                        </Box>
                      </CardHeader>
                      <CardContent>
                        <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'error.main' }}>
                          KES {studentFees.summary.totalBalance.toLocaleString()}
                        </Box>
                        <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                          {studentFees.summary.pendingCount} pending
                        </Box>
                      </CardContent>
                    </Card>
                    <Card>
                      <CardHeader sx={{ pb: 1 }}>
                        <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Payment Rate</Box>
                      </CardHeader>
                      <CardContent>
                        <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
                          {studentFees.summary.totalInvoiced > 0
                            ? Math.round(
                                (studentFees.summary.totalPaid / studentFees.summary.totalInvoiced) *
                                  100
                              )
                            : 0}
                          %
                        </Box>
                        <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Completion rate</Box>
                      </CardContent>
                    </Card>
                  </Box>

                  {/* Invoices Table */}
                  <Card>
                    <CardHeader>
                      <CardTitle>Invoices</CardTitle>
                    </CardHeader>
                    <CardContent>
                      {studentFees.invoices.length === 0 ? (
                        <Box component="p" sx={{ textAlign: 'center', color: 'text.secondary', py: 4 }}>
                          No invoices found for this student
                        </Box>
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
                                  sx={{ cursor: 'pointer', '&:hover': { bgcolor: 'action.hover' } }}
                                  onClick={() => navigate(`/fees/invoice/${invoice.id}`)}
                                >
                                  <TableCell sx={{ fontWeight: 500 }}>
                                    {invoice.invoice_number}
                                  </TableCell>
                                  <TableCell>{invoice.terms?.name || "N/A"}</TableCell>
                                  <TableCell>
                                    KES {Number(invoice.total_amount).toLocaleString()}
                                  </TableCell>
                                  <TableCell sx={{ color: 'success.main' }}>
                                    KES {Number(invoice.paid_amount || 0).toLocaleString()}
                                  </TableCell>
                                  <TableCell
                                    sx={{ color: balance > 0 ? 'error.main' : 'success.main', fontWeight: balance > 0 ? 500 : undefined }}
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
                                <TableCell sx={{ fontWeight: 500 }}>
                                  {payment.payment_reference}
                                </TableCell>
                                <TableCell sx={{ color: 'success.main', fontWeight: 500 }}>
                                  KES {Number(payment.amount).toLocaleString()}
                                </TableCell>
                                <TableCell sx={{ textTransform: 'capitalize' }}>{payment.method}</TableCell>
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
                  <ErrorIcon sx={{ height: 16, width: 16 }} />
                  <AlertDescription>No fee information found for this student</AlertDescription>
                </Alert>
              )}
            </>
          ) : (
            <Alert>
              <ErrorIcon sx={{ height: 16, width: 16 }} />
              <AlertDescription>
                No students found matching "{activeSearch}". Try a different search term.
              </AlertDescription>
            </Alert>
          )}
        </>
      )}
    </Box>
  );
}
