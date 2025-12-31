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
import { supabase } from "@/integrations/supabase/client";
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

      const { data, error } = await supabase
        .from("invoices")
        .select(`
          id,
          invoice_number,
          total_amount,
          paid_amount,
          status,
          due_date,
          created_at,
          description,
          academic_years(name),
          terms(name)
        `)
        .eq("student_id", selectedChildId)
        .eq("tenant_id", profile.tenant_id)
        .order("created_at", { ascending: false });

      if (error) throw error;
      return data || [];
    },
    enabled: !!selectedChildId && !!profile?.tenant_id,
  });

  // Get selected child's payments
  const { data: payments, isLoading: paymentsLoading } = useQuery({
    queryKey: ["child-payments", selectedChildId, profile?.tenant_id],
    queryFn: async () => {
      if (!selectedChildId || !profile?.tenant_id) return [];

      const { data, error } = await supabase
        .from("payments")
        .select(`
          id,
          amount,
          payment_method,
          payment_reference,
          status,
          paid_at,
          created_at,
          invoices(invoice_number, description)
        `)
        .eq("tenant_id", profile.tenant_id)
        .in("invoice_id", invoices?.map(inv => inv.id) || [])
        .order("paid_at", { ascending: false });

      if (error) throw error;
      return data || [];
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
        return <CheckCircleIcon className="h-4 w-4 text-green-600" />;
      case "partial":
        return <AccessTimeIcon className="h-4 w-4 text-yellow-600" />;
      case "pending":
        return <AccessTimeIcon className="h-4 w-4 text-orange-600" />;
      case "overdue":
        return <CancelIcon className="h-4 w-4 text-red-600" />;
      default:
        return <DescriptionIcon className="h-4 w-4" />;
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
      <div className="space-y-6">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-32 w-full" />
      </div>
    );
  }

  if (children.length === 0) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold">Fees & Payments</h1>
          <p className="text-muted-foreground">
            View statements, pay fees, and access receipts
          </p>
        </div>
        <Alert>
          <ErrorIcon className="h-4 w-4" />
          <AlertDescription>
            No children found. Please contact the school administrator to link your child's account.
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Fees & Payments</h1>
          <p className="text-muted-foreground">
            View statements, pay fees, and access receipts
          </p>
        </div>
      </div>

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
          <ErrorIcon className="h-4 w-4" />
          <AlertDescription>
            Please select a child to view their fees.
          </AlertDescription>
        </Alert>
      ) : (
        <>
          {/* Financial Summary Cards */}
          <div className="grid gap-4 md:grid-cols-3">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Outstanding Balance</CardTitle>
                <DescriptionIcon className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{formatCurrency(totalOwed)}</div>
                <p className="text-xs text-muted-foreground">
                  Amount due
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Total Paid</CardTitle>
                <CheckCircleIcon className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{formatCurrency(totalPaid)}</div>
                <p className="text-xs text-muted-foreground">
                  Payments received
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Total Invoiced</CardTitle>
                <ReceiptIcon className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{formatCurrency(totalInvoiced)}</div>
                <p className="text-xs text-muted-foreground">
                  {selectedChild?.name}
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Invoices Table */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <DescriptionIcon className="h-5 w-5" />
                Fee Statements
              </CardTitle>
              <CardDescription>All invoices for {selectedChild?.name}</CardDescription>
            </CardHeader>
            <CardContent>
              {invoicesLoading ? (
                <div className="space-y-2">
                  <Skeleton className="h-12 w-full" />
                  <Skeleton className="h-12 w-full" />
                  <Skeleton className="h-12 w-full" />
                </div>
              ) : !invoices || invoices.length === 0 ? (
                <Alert>
                  <ErrorIcon className="h-4 w-4" />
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
                      <TableHead className="text-right">Amount</TableHead>
                      <TableHead className="text-right">Paid</TableHead>
                      <TableHead className="text-right">Balance</TableHead>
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
                          <TableCell className="font-medium">{invoice.invoice_number}</TableCell>
                          <TableCell>
                            <div className="space-y-1">
                              <div>{invoice.description || "School Fees"}</div>
                              {invoice.terms?.name && (
                                <div className="text-xs text-muted-foreground">
                                  {invoice.terms.name}
                                  {invoice.academic_years?.name && ` - ${invoice.academic_years.name}`}
                                </div>
                              )}
                            </div>
                          </TableCell>
                          <TableCell>
                            {invoice.due_date ? format(new Date(invoice.due_date), "MMM d, yyyy") : "—"}
                          </TableCell>
                          <TableCell className="text-right">{formatCurrency(total)}</TableCell>
                          <TableCell className="text-right">{formatCurrency(paid)}</TableCell>
                          <TableCell className="text-right font-medium">{formatCurrency(balance)}</TableCell>
                          <TableCell>
                            <Badge variant={getStatusBadgeVariant(invoice.status)} className="flex items-center gap-1 w-fit">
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
              <CardTitle className="flex items-center gap-2">
                <ReceiptIcon className="h-5 w-5" />
                Payment History
              </CardTitle>
              <CardDescription>Recent payments and receipts</CardDescription>
            </CardHeader>
            <CardContent>
              {paymentsLoading ? (
                <div className="space-y-2">
                  <Skeleton className="h-12 w-full" />
                  <Skeleton className="h-12 w-full" />
                </div>
              ) : !payments || payments.length === 0 ? (
                <Alert>
                  <ErrorIcon className="h-4 w-4" />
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
                      <TableHead className="text-right">Amount</TableHead>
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
                          <div className="space-y-1">
                            <div className="font-medium">{payment.invoices?.invoice_number || "—"}</div>
                            {payment.invoices?.description && (
                              <div className="text-xs text-muted-foreground">
                                {payment.invoices.description}
                              </div>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="capitalize">{payment.payment_method || "—"}</TableCell>
                        <TableCell className="font-mono text-xs">{payment.payment_reference || "—"}</TableCell>
                        <TableCell className="text-right font-medium">
                          {formatCurrency(Number(payment.amount || 0))}
                        </TableCell>
                        <TableCell>
                          <Badge variant={payment.status === "completed" ? "default" : "secondary"}>
                            {payment.status}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <Button variant="ghost" size="sm">
                            <DownloadIcon className="h-4 w-4 mr-1" />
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
    </div>
  );
};

export default ChildFees;
