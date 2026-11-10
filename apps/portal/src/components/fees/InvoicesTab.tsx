import { useState } from "react";
import { CLIENT_ROW_EXPORT_ADMITTED } from "@/lib/release/clientRowExport";
import Box from "@mui/material/Box";
import ErrorIcon from "@mui/icons-material/Error";
import AddIcon from "@mui/icons-material/Add";
import DeleteIcon from "@mui/icons-material/Delete";
import DescriptionIcon from "@mui/icons-material/Description";
import DownloadIcon from "@mui/icons-material/Download";
import ReceiptIcon from "@mui/icons-material/Receipt";
import VisibilityIcon from "@mui/icons-material/Visibility";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { InvoiceExportDialog } from "./InvoiceExportDialog";
import { ManualPaymentDialog } from "./ManualPaymentDialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useInvoices, useDeleteInvoice } from "@/hooks/useFees";
import { CreateInvoiceDialog } from "./InvoiceDialog";
import { useNavigate } from "react-router-dom";
import { ConfirmationDialog } from "@/components/ui/confirmation-dialog";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { prodConsole } from "@/lib/production-logger";
import { toast } from "sonner";
import { deriveStoredFeeBalance, formatStoredFeeMoney } from "@/lib/fee-currency";
import { formatDbDate } from "@/lib/db-calendar-date";
import { compareExactMoney } from '@/lib/exact-money';
import { InvoiceContinuationControls } from '@/components/finance/InvoiceContinuationControls';
interface InvoiceWithDetails {
  id: string;
  invoice_number: string;
  total_amount: string;
  paid_amount: string;
  status: string;
  due_date: string;
  currency?: string | null;
  students?: {
    id?: string;
    first_name?: string;
    last_name?: string;
    admission_number?: string;
  } | null;
  terms?: {
    name: string;
  } | null;
}

export function InvoicesTab() {
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [exportDialogOpen, setExportDialogOpen] = useState(false);
  const [manualPaymentInvoice, setManualPaymentInvoice] = useState<InvoiceWithDetails | null>(null);
  const [deleteConfirmation, setDeleteConfirmation] = useState<{ open: boolean; id: string | null }>({ open: false, id: null });

  const { data: invoices, error, fetchNextPage, hasNextPage, isError, isFetchingNextPage, isLoading, loadMoreError, restartFromFirstPage, snapshotConflict } = useInvoices({
    status: statusFilter === "all" ? undefined : statusFilter
  });

  const deleteMutation = useDeleteInvoice();
  const navigate = useNavigate();

  const handleDelete = (id: string) => setDeleteConfirmation({ open: true, id });

  const confirmDelete = async () => {
    if (deleteConfirmation.id) {
      deleteMutation.mutate(deleteConfirmation.id, {
        onSuccess: () => {
             setDeleteConfirmation({ open: false, id: null });
        },
        onError: (error) => {
            prodConsole.error("Failed to delete invoice:", error);
            // The cancel request previously failed behind a console-only error,
            // leaving the finance user with no indication that the invoice stayed active.
            toast.error(`Failed to cancel invoice: ${error instanceof Error ? error.message : "Unknown error"}`);
        }
      });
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
      case "cancelled":
        return "secondary";
      default:
        return "secondary";
    }
  };

  const typedInvoices: InvoiceWithDetails[] | undefined = invoices;

  return (
    <>
      <Card>
        <CardHeader>
          <Box sx={{ display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, alignItems: { xs: 'flex-start', sm: 'center' }, justifyContent: 'space-between', gap: { xs: 2, sm: 1 } }}>
            <CardTitle sx={{ fontSize: { md: '1.125rem' } }}>Invoices</CardTitle>
            <Box sx={{ display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, gap: { xs: 1.5, sm: 1 }, width: { xs: '100%', sm: 'auto' } }}>
              <Box sx={{ width: { xs: '100%', sm: 150 } }}>
                <Select value={statusFilter} onValueChange={setStatusFilter}>
                  <SelectTrigger>
                    <SelectValue placeholder="All Status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Status</SelectItem>
                    <SelectItem value="pending">Pending</SelectItem>
                    <SelectItem value="paid">Paid</SelectItem>
                    <SelectItem value="overdue">Overdue</SelectItem>
                    <SelectItem value="cancelled">Cancelled</SelectItem>
                  </SelectContent>
                </Select>
              </Box>
              {CLIENT_ROW_EXPORT_ADMITTED && (
                <Button
                  variant="outline"
                  onClick={() => setExportDialogOpen(true)}
                  sx={{ width: { sm: 'auto' }, height: { md: 36 } }}
                >
                  <DownloadIcon sx={{ mr: 1, height: { sm: 16 }, width: { sm: 16 } }} />
                  Export
                </Button>
              )}
              <Button onClick={() => setIsCreateDialogOpen(true)} sx={{ width: { sm: 'auto' }, height: { md: 36 } }}>
                <AddIcon sx={{ mr: 1, height: { sm: 16 }, width: { sm: 16 } }} />
                Create Invoice
              </Button>
            </Box>
          </Box>
        </CardHeader>
        <CardContent>
          {isError ? (
            <Alert variant="destructive" sx={{ my: 2 }}>
              <ErrorIcon sx={{ height: 16, width: 16 }} />
              <AlertTitle>Error</AlertTitle>
              <AlertDescription>
                {error instanceof Error ? error.message : "Failed to load invoices. Please try again."}
              </AlertDescription>
            </Alert>
          ) : isLoading ? (
            <Box sx={{ display: 'flex', justifyContent: 'center', p: 4 }}>Loading...</Box>
          ) : !typedInvoices || typedInvoices.length === 0 ? (
            <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', py: { sm: 6 }, textAlign: 'center', px: 2 }}>
              <DescriptionIcon sx={{ height: { sm: 48 }, width: { sm: 48 }, color: 'text.secondary', mb: { sm: 2 } }} />
              <Box component="h3" sx={{ fontSize: { sm: '1.125rem' }, fontWeight: 600, mb: { sm: 1 } }}>No Invoices</Box>
              <Box component="p" sx={{ fontSize: { sm: '0.875rem' }, color: 'text.secondary', mb: { sm: 2 } }}>
                Create your first invoice for a student
              </Box>
              <Button onClick={() => setIsCreateDialogOpen(true)} sx={{ height: { md: 36 } }}>
                <AddIcon sx={{ mr: 1, height: { sm: 16 }, width: { sm: 16 } }} />
                Create Invoice
              </Button>
            </Box>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Invoice #</TableHead>
                  <TableHead>Student</TableHead>
                  <TableHead>Term</TableHead>
                  <TableHead>Total</TableHead>
                  <TableHead>Paid</TableHead>
                  <TableHead>Balance</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Due Date</TableHead>
                  <TableHead sx={{ textAlign: 'right' }}>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {typedInvoices.map((invoice) => {
                  const balance = deriveStoredFeeBalance(invoice.total_amount, invoice.paid_amount);
                  const studentName = invoice.students
                    ? `${invoice.students.first_name} ${invoice.students.last_name}`.trim()
                    : "Unknown Student";

                  return (
                    <TableRow key={invoice.id}>
                      <TableCell sx={{ fontWeight: 500 }}>{invoice.invoice_number}</TableCell>
                      <TableCell>
                        <Button
                          variant="ghost"
                          onClick={() => { void navigate(`/students/${invoice.students?.id}/details`); }}
                          sx={{ background: 'none', border: 'none', cursor: 'pointer', fontWeight: 500, textDecoration: 'underline', color: 'inherit', p: 0, minWidth: 'auto' }}
                        >
                          {studentName}
                        </Button>
                      </TableCell>
                      <TableCell>{invoice.terms?.name || "-"}</TableCell>
                      {/* INV-MONEY-001: render every mapped Decimal in its invoice row's stored unit. */}
                      <TableCell>{formatStoredFeeMoney(invoice.total_amount, invoice.currency)}</TableCell>
                      <TableCell sx={{ color: 'success.main' }}>
                        {formatStoredFeeMoney(invoice.paid_amount, invoice.currency)}
                      </TableCell>
                      <TableCell
                        sx={{ color: compareExactMoney(balance, '0.00') === 1 ? 'error.main' : 'success.main', fontWeight: compareExactMoney(balance, '0.00') === 1 ? 500 : undefined }}
                      >
                        {formatStoredFeeMoney(balance, invoice.currency)}
                      </TableCell>
                      <TableCell>
                        <Badge variant={getStatusColor(invoice.status)}>
                          {invoice.status}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {invoice.due_date
                          ? formatDbDate(invoice.due_date, "MMM d, yyyy")
                          : "N/A"}
                      </TableCell>
                      <TableCell sx={{ textAlign: 'right' }}>
                        <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: { sm: 0.5 } }}>
                          {compareExactMoney(balance, '0.00') === 1 && (
                            <Button
                              variant="outline"
                              size="icon"
                              onClick={() => setManualPaymentInvoice(invoice)}
                              title="Record Manual Payment"
                              sx={{ height: { md: 36 }, width: { md: 36 } }}
                            >
                              <ReceiptIcon sx={{ height: { sm: 16 }, width: { sm: 16 } }} />
                            </Button>
                          )}
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label={`View invoice ${invoice.invoice_number}`}
                            onClick={() => { void navigate(`/invoice/${invoice.id}`); }}
                            sx={{ height: { md: 36 }, width: { md: 36 } }}
                          >
                            <VisibilityIcon sx={{ height: { sm: 16 }, width: { sm: 16 } }} />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label={`Delete invoice ${invoice.invoice_number}`}
                            onClick={() => handleDelete(invoice.id)}
                            sx={{ height: { md: 36 }, width: { md: 36 } }}
                          >
                            <DeleteIcon sx={{ height: { sm: 16 }, width: { sm: 16 } }} />
                          </Button>
                        </Box>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
          <InvoiceContinuationControls fetchNextPage={fetchNextPage} hasNextPage={hasNextPage} isFetchingNextPage={isFetchingNextPage} loadMoreError={loadMoreError} restartFromFirstPage={restartFromFirstPage} snapshotConflict={snapshotConflict} />
        </CardContent>
      </Card>

      <CreateInvoiceDialog
        open={isCreateDialogOpen}
        onOpenChange={setIsCreateDialogOpen}
      />

      <InvoiceExportDialog
        open={exportDialogOpen}
        onOpenChange={setExportDialogOpen}
      />

      {manualPaymentInvoice && (
        <ManualPaymentDialog
          open={!!manualPaymentInvoice}
          onOpenChange={(open) => !open && setManualPaymentInvoice(null)}
          invoiceId={manualPaymentInvoice.id}
          invoiceNumber={manualPaymentInvoice.invoice_number}
          studentId={manualPaymentInvoice.students?.id}
          currency={manualPaymentInvoice.currency}
          outstandingAmount={deriveStoredFeeBalance(manualPaymentInvoice.total_amount, manualPaymentInvoice.paid_amount) ?? '0.00'}
        />
      )}

      <ConfirmationDialog
        open={deleteConfirmation.open}
        onOpenChange={(open) => setDeleteConfirmation({ open, id: deleteConfirmation.id })}
        title="Delete Invoice"
        description="Are you sure you want to delete this invoice? This action cannot be undone."
        confirmText="Delete"
        cancelText="Cancel"
        variant="destructive"
        onConfirm={confirmDelete}
      />
    </>
  );
}
