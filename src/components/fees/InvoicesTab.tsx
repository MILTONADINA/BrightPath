import { useState } from "react";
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
import type { Invoice } from "@/types/database";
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
import { format } from "date-fns";
import { CreateInvoiceDialog } from "./InvoiceDialog";
import { useNavigate } from "react-router-dom";
import { ConfirmationDialog } from "@/components/ui/confirmation-dialog";

export function InvoicesTab() {
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [exportDialogOpen, setExportDialogOpen] = useState(false);
  const [manualPaymentInvoice, setManualPaymentInvoice] = useState<Invoice | null>(null);
  const [deleteConfirmation, setDeleteConfirmation] = useState<{ open: boolean; id: string | null }>({ open: false, id: null });

  const { data: invoices, isLoading } = useInvoices(undefined, statusFilter);
  const deleteMutation = useDeleteInvoice();
  const navigate = useNavigate();

  const handleDelete = async (id: string) => {
    setDeleteConfirmation({ open: true, id });
  };

  const confirmDelete = async () => {
    if (deleteConfirmation.id) {
      await deleteMutation.mutateAsync(deleteConfirmation.id);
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

  return (
    <>
      <Card>
        <CardHeader>
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 sm:gap-2">
            <CardTitle className="text-2xl sm:text-xl md:text-lg">Invoices</CardTitle>
            <div className="flex flex-col sm:flex-row gap-3 sm:gap-2 w-full sm:w-auto">
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="w-full sm:w-[150px] h-12 sm:h-10">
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
              <Button
                variant="outline"
                onClick={() => setExportDialogOpen(true)}
                className="w-full sm:w-auto h-12 sm:h-10 md:h-9 touch-manipulation"
              >
                <DownloadIcon className="mr-2 h-5 w-5 sm:h-4 sm:w-4" />
                Export
              </Button>
              <Button onClick={() => setIsCreateDialogOpen(true)} className="w-full sm:w-auto h-12 sm:h-10 md:h-9 touch-manipulation">
                <AddIcon className="mr-2 h-5 w-5 sm:h-4 sm:w-4" />
                Create Invoice
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div>Loading...</div>
          ) : !invoices || invoices.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 sm:py-12 text-center px-4">
              <DescriptionIcon className="h-16 w-16 sm:h-12 sm:w-12 text-muted-foreground mb-6 sm:mb-4" />
              <h3 className="text-2xl sm:text-lg font-semibold mb-3 sm:mb-2">No Invoices</h3>
              <p className="text-base sm:text-sm text-muted-foreground mb-6 sm:mb-4">
                Create your first invoice for a student
              </p>
              <Button onClick={() => setIsCreateDialogOpen(true)} className="h-12 sm:h-10 md:h-9 touch-manipulation">
                <AddIcon className="mr-2 h-5 w-5 sm:h-4 sm:w-4" />
                Create Invoice
              </Button>
            </div>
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
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {invoices.map((invoice) => {
                  const balance = invoice.total_amount - (invoice.paid_amount || 0);
                  return (
                    <TableRow key={invoice.id}>
                      <TableCell className="font-medium">{invoice.invoice_number}</TableCell>
                      <TableCell>
                        <button
                          onClick={() => navigate(`/students/${invoice.students?.id}`)}
                          className="text-primary hover:underline font-medium transition-colors"
                        >
                          {invoice.students?.profiles?.full_name || "N/A"}
                        </button>
                      </TableCell>
                      <TableCell>{invoice.terms?.name || "N/A"}</TableCell>
                      <TableCell>KES {invoice.total_amount.toLocaleString()}</TableCell>
                      <TableCell className="text-success">
                        KES {(invoice.paid_amount || 0).toLocaleString()}
                      </TableCell>
                      <TableCell
                        className={balance > 0 ? "text-destructive font-medium" : "text-success"}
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
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2 sm:gap-1">
                          {balance > 0 && (
                            <Button
                              variant="outline"
                              size="icon"
                              onClick={() => setManualPaymentInvoice(invoice)}
                              title="Record Manual Payment"
                              className="h-11 w-11 sm:h-10 sm:w-10 md:h-9 md:w-9 touch-manipulation"
                            >
                              <ReceiptIcon className="h-5 w-5 sm:h-4 sm:w-4" />
                            </Button>
                          )}
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => navigate(`/fees/invoice/${invoice.id}`)}
                            className="h-11 w-11 sm:h-10 sm:w-10 md:h-9 md:w-9 touch-manipulation"
                          >
                            <VisibilityIcon className="h-5 w-5 sm:h-4 sm:w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleDelete(invoice.id)}
                            className="h-11 w-11 sm:h-10 sm:w-10 md:h-9 md:w-9 touch-manipulation"
                          >
                            <DeleteIcon className="h-5 w-5 sm:h-4 sm:w-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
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
          outstandingAmount={manualPaymentInvoice.total_amount - (manualPaymentInvoice.paid_amount || 0)}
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
