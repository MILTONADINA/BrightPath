import { useState } from "react";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import CancelIcon from "@mui/icons-material/Cancel";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CreditCardIcon from "@mui/icons-material/CreditCard";
import DescriptionIcon from "@mui/icons-material/Description";
import DownloadIcon from "@mui/icons-material/Download";
import ErrorIcon from "@mui/icons-material/Error";
import ReceiptIcon from "@mui/icons-material/Receipt";
import { useQuery } from "@tanstack/react-query";
import { studentPortalService } from "@/lib/api/student-portal";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";
import { useChildrenForParent } from "@/hooks/useStudents";
import { format } from "date-fns";
import { formatCurrency } from "@/lib/utils";
import Box from "@mui/material/Box";

const ChildFees = () => {
  const { profile } = useAuth();
  const [selectedChildId, setSelectedChildId] = useState<string>("");

  // Get parent's children
  const { data: childrenData, isLoading: childrenLoading } = useChildrenForParent(profile?.id || "");

  // Transform children data
  type StudentWithProfile = {
    id: string;
    admission_number?: string | null;
    profiles?: {
      id?: string;
      full_name?: string | null;
    } | null;
    enrollments?: Array<{
      id?: string;
      class_id?: string | null;
      classes?: {
        name?: string | null;
      } | null;
    }> | null;
  };

  const children = childrenData?.map((s: StudentWithProfile) => ({
    id: s.id,
    name: s.profiles?.full_name || "Unknown",
    admissionNumber: s.admission_number || "",
    class: s.enrollments?.[0]?.classes?.name || "Not assigned",
    profileId: s.profiles?.id || "",
  })) || [];

  // Auto-select first child if only one
  if (children.length === 1 && !selectedChildId) {
    setSelectedChildId(children[0].id);
  }

  // Get selected child's invoices
  const { data: invoices, isLoading: invoicesLoading } = useQuery({
    queryKey: ["child-invoices", selectedChildId, profile?.tenant_id],
    queryFn: async () => {
      if (!selectedChildId || !profile?.tenant_id) return [];
      return studentPortalService.getChildInvoices(selectedChildId, profile.tenant_id);
    },
    enabled: !!selectedChildId && !!profile?.tenant_id,
  });

  // Get selected child's payments
  const { data: payments, isLoading: paymentsLoading } = useQuery({
    queryKey: ["child-payments", selectedChildId, profile?.tenant_id, invoices],
    queryFn: async () => {
      if (!selectedChildId || !profile?.tenant_id || !invoices) return [];
      const invoiceIds = invoices.map(inv => inv.id);
      return studentPortalService.getChildPayments(profile.tenant_id, invoiceIds);
    },
    enabled: !!selectedChildId && !!profile?.tenant_id && !!invoices,
  });

  const selectedChild = children.find(c => c.id === selectedChildId);

  // Calculate financial summary
  const totalOwed = invoices?.reduce((sum, inv) => {
    const total = Number(inv.total_amount || 0);
    const paid = Number(inv.paid_amount || 0);
    return sum + (total - paid);
  }, 0) || 0;

  const totalPaid = invoices?.reduce((sum, inv) => sum + Number(inv.paid_amount || 0), 0) || 0;
  const totalInvoiced = invoices?.reduce((sum, inv) => sum + Number(inv.total_amount || 0), 0) || 0;

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "paid":
        return <CheckCircleIcon sx={{ height: 16, width: 16, color: 'success.main' }} />;
      case "partial":
        return <AccessTimeIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />;
      case "pending":
        return <AccessTimeIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />;
      case "overdue":
        return <CancelIcon sx={{ height: 16, width: 16, color: 'error.main' }} />;
      default:
        return <DescriptionIcon sx={{ height: 16, width: 16 }} />;
    }
  };

  const getStatusBadgeVariant = (status: string): "default" | "secondary" | "destructive" | "outline" => {
    switch (status) {
      case "paid":
        return "default";
      case "partial":
        return "secondary";
      case "overdue":
        return "destructive";
      default:
        return "outline";
    }
  };

  if (childrenLoading) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <Skeleton sx={{ height: 32, width: 256 }} />
        <Skeleton sx={{ height: 128, width: '100%' }} />
      </Box>
    );
  }

  if (children.length === 0) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <div>
          <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Fees & Payments</Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>
            View statements, pay fees, and access receipts
          </Box>
        </div>
        <Alert>
          <ErrorIcon sx={{ height: 16, width: 16 }} />
          <AlertDescription>
            No children found. Please contact the school administrator to link your child's account.
          </AlertDescription>
        </Alert>
      </Box>
    );
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Fees & Payments</Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>
            View statements, pay fees, and access receipts
          </Box>
        </div>
      </Box>

      {/* Child Selector (if multiple children) */}
      {children.length > 1 && (
        <Card>
          <CardHeader>
            <CardTitle>Select Child</CardTitle>
          </CardHeader>
          <CardContent>
            <Select value={selectedChildId} onValueChange={setSelectedChildId}>
              <SelectTrigger>
                <SelectValue placeholder="Choose a child" />
              </SelectTrigger>
              <SelectContent>
                {children.map((child) => (
                  <SelectItem key={child.id} value={child.id}>
                    {child.name} ({child.class})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </CardContent>
        </Card>
      )}

      {!selectedChildId ? (
        <Alert>
          <ErrorIcon sx={{ height: 16, width: 16 }} />
          <AlertDescription>
            Please select a child to view their fees.
          </AlertDescription>
        </Alert>
      ) : (
        <>
          {/* Financial Summary Cards */}
          <Box sx={{ gridTemplateColumns: { md: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 2 }}>
            <Card>
              <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
                <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Outstanding Balance</CardTitle>
                <DescriptionIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
              </CardHeader>
              <CardContent>
                <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{formatCurrency(totalOwed)}</Box>
                <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                  Amount due
                </Box>
              </CardContent>
            </Card>

            <Card>
              <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
                <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Paid</CardTitle>
                <CheckCircleIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
              </CardHeader>
              <CardContent>
                <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{formatCurrency(totalPaid)}</Box>
                <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                  Payments received
                </Box>
              </CardContent>
            </Card>

            <Card>
              <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
                <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Invoiced</CardTitle>
                <ReceiptIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
              </CardHeader>
              <CardContent>
                <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{formatCurrency(totalInvoiced)}</Box>
                <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                  {selectedChild?.name}
                </Box>
              </CardContent>
            </Card>
          </Box>

          {/* Invoices Table */}
          <Card>
            <CardHeader>
              <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <DescriptionIcon sx={{ height: 20, width: 20 }} />
                Fee Statements
              </CardTitle>
              <CardDescription>All invoices for {selectedChild?.name}</CardDescription>
            </CardHeader>
            <CardContent>
              {invoicesLoading ? (
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Skeleton sx={{ height: 48, width: '100%' }} />
                  <Skeleton sx={{ height: 48, width: '100%' }} />
                  <Skeleton sx={{ height: 48, width: '100%' }} />
                </Box>
              ) : !invoices || invoices.length === 0 ? (
                <Alert>
                  <ErrorIcon sx={{ height: 16, width: 16 }} />
                  <AlertDescription>
                    No invoices found for this student.
                  </AlertDescription>
                </Alert>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Invoice #</TableHead>
                      <TableHead>Description</TableHead>
                      <TableHead>Due Date</TableHead>
                      <TableHead sx={{ textAlign: 'right' }}>Amount</TableHead>
                      <TableHead sx={{ textAlign: 'right' }}>Paid</TableHead>
                      <TableHead sx={{ textAlign: 'right' }}>Balance</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {invoices.map((invoice) => {
                      const total = Number(invoice.total_amount || 0);
                      const paid = Number(invoice.paid_amount || 0);
                      const balance = total - paid;

                      return (
                        <TableRow key={invoice.id}>
                          <TableCell sx={{ fontWeight: 500 }}>{invoice.invoice_number}</TableCell>
                          <TableCell>
                            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                              <div>{invoice.description || "School Fees"}</div>
                              {invoice.terms?.name && (
                                <Box sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                                  {invoice.terms.name}
                                  {invoice.academic_years?.name && ` - ${invoice.academic_years.name}`}
                                </Box>
                              )}
                            </Box>
                          </TableCell>
                          <TableCell>
                            {invoice.due_date ? format(new Date(invoice.due_date), "MMM d, yyyy") : "—"}
                          </TableCell>
                          <TableCell sx={{ textAlign: 'right' }}>{formatCurrency(total)}</TableCell>
                          <TableCell sx={{ textAlign: 'right' }}>{formatCurrency(paid)}</TableCell>
                          <TableCell sx={{ textAlign: 'right', fontWeight: 500 }}>{formatCurrency(balance)}</TableCell>
                          <TableCell>
                            <Badge variant={getStatusBadgeVariant(invoice.status)} sx={{ display: 'flex', alignItems: 'center', gap: 0.5, width: 'fit-content' }}>
                              {getStatusIcon(invoice.status)}
                              {invoice.status}
                            </Badge>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>

          {/* Payment History */}
          <Card>
            <CardHeader>
              <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <ReceiptIcon sx={{ height: 20, width: 20 }} />
                Payment History
              </CardTitle>
              <CardDescription>Recent payments and receipts</CardDescription>
            </CardHeader>
            <CardContent>
              {paymentsLoading ? (
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Skeleton sx={{ height: 48, width: '100%' }} />
                  <Skeleton sx={{ height: 48, width: '100%' }} />
                </Box>
              ) : !payments || payments.length === 0 ? (
                <Alert>
                  <ErrorIcon sx={{ height: 16, width: 16 }} />
                  <AlertDescription>
                    No payment history found.
                  </AlertDescription>
                </Alert>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead>Invoice</TableHead>
                      <TableHead>Method</TableHead>
                      <TableHead>Reference</TableHead>
                      <TableHead sx={{ textAlign: 'right' }}>Amount</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {payments.map((payment) => (
                      <TableRow key={payment.id}>
                        <TableCell>
                          {payment.paid_at
                            ? format(new Date(payment.paid_at), "MMM d, yyyy")
                            : format(new Date(payment.created_at), "MMM d, yyyy")}
                        </TableCell>
                        <TableCell>
                          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                            <Box sx={{ fontWeight: 500 }}>{payment.invoices?.invoice_number || "—"}</Box>
                            {payment.invoices?.description && (
                              <Box sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                                {payment.invoices.description}
                              </Box>
                            )}
                          </Box>
                        </TableCell>
                        <TableCell sx={{ textTransform: 'capitalize' }}>{payment.payment_method || "—"}</TableCell>
                        <TableCell sx={{ fontFamily: 'monospace', fontSize: '0.75rem' }}>{payment.payment_reference || "—"}</TableCell>
                        <TableCell sx={{ textAlign: 'right', fontWeight: 500 }}>
                          {formatCurrency(Number(payment.amount || 0))}
                        </TableCell>
                        <TableCell>
                          <Badge variant={payment.status === "completed" ? "default" : "secondary"}>
                            {payment.status}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <Button variant="ghost" size="sm">
                            <DownloadIcon sx={{ height: 16, width: 16, mr: 0.5 }} />
                            Receipt
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </Box>
  );
};

export default ChildFees;
