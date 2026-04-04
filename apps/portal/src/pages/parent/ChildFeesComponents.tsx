/**
 * Sub-components for ChildFees page: InvoicesTable and PaymentHistoryTable
 */

import AccessTimeIcon from "@mui/icons-material/AccessTime";
import CancelIcon from "@mui/icons-material/Cancel";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import DescriptionIcon from "@mui/icons-material/Description";
import DownloadIcon from "@mui/icons-material/Download";
import ErrorIcon from "@mui/icons-material/Error";
import ReceiptIcon from "@mui/icons-material/Receipt";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { format } from "date-fns";
import { formatCurrency } from "@/lib/utils";
import Box from "@mui/material/Box";

export function getStatusIcon(status: string) {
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
}

export function getStatusBadgeVariant(status: string): "default" | "secondary" | "destructive" | "outline" {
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
}

interface Invoice {
  id: string;
  invoice_number?: string;
  description?: string;
  due_date?: string;
  total_amount?: number;
  paid_amount?: number;
  status: string;
  terms?: { name?: string };
  academic_years?: { name?: string };
}

interface InvoicesTableProps {
  invoices?: Invoice[];
  isLoading: boolean;
  childName?: string;
}

export function InvoicesTable({ invoices, isLoading, childName }: InvoicesTableProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <DescriptionIcon sx={{ height: 20, width: 20 }} />
          Fee Statements
        </CardTitle>
        <CardDescription>All invoices for {childName}</CardDescription>
      </CardHeader>
      <CardContent>
        {isLoading ? (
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
                      {invoice.due_date ? format(new Date(invoice.due_date), "MMM d, yyyy") : "\u2014"}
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
  );
}

interface Payment {
  id: string;
  paid_at?: string;
  created_at: string;
  payment_method?: string;
  payment_reference?: string;
  amount?: number;
  status: string;
  invoices?: {
    invoice_number?: string;
    description?: string;
  };
}

interface PaymentHistoryTableProps {
  payments?: Payment[];
  isLoading: boolean;
}

export function PaymentHistoryTable({ payments, isLoading }: PaymentHistoryTableProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <ReceiptIcon sx={{ height: 20, width: 20 }} />
          Payment History
        </CardTitle>
        <CardDescription>Recent payments and receipts</CardDescription>
      </CardHeader>
      <CardContent>
        {isLoading ? (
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
                      <Box sx={{ fontWeight: 500 }}>{payment.invoices?.invoice_number || "\u2014"}</Box>
                      {payment.invoices?.description && (
                        <Box sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                          {payment.invoices.description}
                        </Box>
                      )}
                    </Box>
                  </TableCell>
                  <TableCell sx={{ textTransform: 'capitalize' }}>{payment.payment_method || "\u2014"}</TableCell>
                  <TableCell sx={{ fontFamily: 'monospace', fontSize: '0.75rem' }}>{payment.payment_reference || "\u2014"}</TableCell>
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
  );
}
