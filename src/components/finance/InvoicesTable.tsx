import { useState } from "react";
import CreditCardIcon from "@mui/icons-material/CreditCard";
import DeleteIcon from "@mui/icons-material/Delete";
import DownloadIcon from "@mui/icons-material/Download";
import SmartphoneIcon from "@mui/icons-material/Smartphone";
import VisibilityIcon from "@mui/icons-material/Visibility";
import DescriptionIcon from "@mui/icons-material/Description";
import { useInvoices, useDeleteInvoice } from "@/hooks/useFees";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/shared/EmptyState";
import { useToast } from "@/hooks/useToast";
import { format } from "date-fns";
import { useIsMobile } from "@/hooks/useMobile";
import { useNavigate } from "react-router-dom";
import { InvoiceCard } from "./InvoiceCard";
import { useGenerateInvoicePDF } from "@/hooks/usePdf";
import { INVOICE_STATUS } from "@/lib/constants/finance";
import { MpesaPaymentDialog } from "@/components/fees/MpesaPaymentDialog";
import { StripePaymentDialog } from "@/components/fees/StripePaymentDialog";
import { Invoice } from "@/types/common";

interface InvoicesTableProps {
  searchQuery: string;
}

export default function InvoicesTable({ searchQuery }: InvoicesTableProps) {
  const { toast } = useToast();
  const isMobile = useIsMobile();
  const navigate = useNavigate();
  const generateInvoicePDF = useGenerateInvoicePDF();

  const { data: allInvoices = [], isLoading } = useInvoices();
  const { mutate: deleteInvoice } = useDeleteInvoice();
  
  // Payment dialog state
  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | null>(null);
  const [mpesaDialogOpen, setMpesaDialogOpen] = useState(false);
  const [stripeDialogOpen, setStripeDialogOpen] = useState(false);

  // Client-side filtering
  const invoices = allInvoices.filter((invoice) => {
    if (!searchQuery) return true;
    const searchLower = searchQuery.toLowerCase();
    return (
      invoice.invoice_number.toLowerCase().includes(searchLower) ||
      `${invoice.students?.first_name} ${invoice.students?.last_name}`.toLowerCase().includes(searchLower) ||
      invoice.students?.admission_number?.toLowerCase().includes(searchLower)
    );
  });

  const handleDelete = (id: string) => {
    deleteInvoice(id, {
      onSuccess: () => {
        toast({ title: "Invoice deleted successfully" });
      },
      onError: (error) => {
        console.error(error);
        toast({
          title: "Error deleting invoice",
          variant: "destructive",
        });
      }
    });
  };

  const getStatusBadge = (status: string) => {
    const variants: Record<
      string,
      "default" | "secondary" | "destructive" | "outline"
    > = {
      [INVOICE_STATUS.PAID]: "default",
      [INVOICE_STATUS.PARTIAL]: "secondary",
      [INVOICE_STATUS.PENDING]: "outline",
      [INVOICE_STATUS.OVERDUE]: "destructive",
      [INVOICE_STATUS.DRAFT]: "outline",
      [INVOICE_STATUS.CANCELLED]: "outline",
    };
    return <Badge variant={variants[status] ?? "outline"}>{status}</Badge>;
  };

  if (isLoading) {
    return <div className="text-center py-8">Loading invoices...</div>;
  }

  // Helper to convert invoice to Invoice type
  const convertToInvoice = (inv: typeof allInvoices[0]): Invoice => {
    return {
      id: inv.id,
      invoice_number: inv.invoice_number,
      student_id: inv.student_id,
      term_id: inv.term_id || "",
      total_amount: inv.total_amount,
      paid_amount: inv.amount_paid || 0,
      status: inv.status as Invoice["status"],
      due_date: inv.due_date,
      created_at: inv.created_at,
      updated_at: inv.updated_at,
      created_by: inv.created_by || null,
      notes: inv.notes || null,
      last_reminder_sent_at: null,
      reminder_count: 0,
    };
  };

  const handleMpesaPayment = (invoice: typeof allInvoices[0]) => {
    setSelectedInvoice(convertToInvoice(invoice));
    setMpesaDialogOpen(true);
  };

  const handleStripePayment = (invoice: typeof allInvoices[0]) => {
    setSelectedInvoice(convertToInvoice(invoice));
    setStripeDialogOpen(true);
  };

  // Mobile card view
  if (isMobile) {
    return (
      <>
        <div className="space-y-3">
          {invoices?.map((invoice) => {
            const balance = invoice.total_amount - (invoice.amount_paid || 0);
            const hasBalance = balance > 0 && invoice.status !== "paid" && invoice.status !== "cancelled";
            
            return (
              <InvoiceCard
                key={invoice.id}
                invoice={{
                  ...invoice,
                  paid_amount: invoice.amount_paid,
                  // @ts-expect-error - Handling compat with InvoiceCard type
                  student: invoice.students,
                  balance
                }}
                onView={(id) => {
                  navigate(`/invoice/${id}`);
                }}
                onDelete={(id) => handleDelete(id)}
                onDownload={(id) => {
                  generateInvoicePDF.mutate(id, {
                    onSuccess: () => {
                      toast({
                        title: "Success",
                        description: "Invoice PDF generated successfully",
                      });
                    },
                    onError: (error: Error) => {
                      toast({
                        title: "Error",
                        description:
                          error.message || "Failed to generate invoice PDF",
                        variant: "destructive",
                      });
                    },
                  });
                }}
                onMpesaPayment={hasBalance ? () => handleMpesaPayment(invoice) : undefined}
                onStripePayment={hasBalance ? () => handleStripePayment(invoice) : undefined}
              />
            );
          })}
          {(!invoices || invoices.length === 0) && (
            <EmptyState
              icon={DescriptionIcon}
              title="No invoices found"
              description="No invoices match your search criteria."
            />
          )}
        </div>
        
        {/* Payment Dialogs */}
        {selectedInvoice && (
          <>
            <MpesaPaymentDialog
              open={mpesaDialogOpen}
              onOpenChange={setMpesaDialogOpen}
              invoice={selectedInvoice}
              balance={selectedInvoice.total_amount - selectedInvoice.paid_amount}
            />
            <StripePaymentDialog
              open={stripeDialogOpen}
              onOpenChange={setStripeDialogOpen}
              invoice={selectedInvoice}
              balance={selectedInvoice.total_amount - selectedInvoice.paid_amount}
            />
          </>
        )}
      </>
    );
  }

  // Desktop table view
  return (
    <div className="border rounded-lg overflow-hidden">
      <div className="overflow-x-auto">
        <Table role="table" aria-label="Invoices list">
          <TableHeader>
            <TableRow>
              <TableHead scope="col">Invoice #</TableHead>
              <TableHead scope="col">Student</TableHead>
              <TableHead scope="col">Total Amount</TableHead>
              <TableHead scope="col">Paid Amount</TableHead>
              <TableHead scope="col">Balance</TableHead>
              <TableHead scope="col">Due Date</TableHead>
              <TableHead scope="col">Status</TableHead>
              <TableHead scope="col" className="text-right">
                Actions
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {invoices?.length > 0 ? (
              invoices.map((invoice) => {
                const balance = invoice.total_amount - (invoice.amount_paid || 0);
                const hasBalance = balance > 0 && invoice.status !== "paid" && invoice.status !== "cancelled";
                
                return (
                  <TableRow key={invoice.id} data-testid="invoice-row">
                    <TableCell className="font-medium">
                      {invoice.invoice_number}
                    </TableCell>
                    <TableCell>
                      {invoice.students?.first_name} {invoice.students?.last_name}
                      <br />
                      <span className="text-xs text-muted-foreground">
                        {invoice.students?.admission_number}
                      </span>
                    </TableCell>
                    <TableCell>${invoice.total_amount.toLocaleString()}</TableCell>
                    <TableCell>
                      ${(invoice.amount_paid || 0).toLocaleString()}
                    </TableCell>
                    <TableCell>
                      $
                      {balance.toLocaleString()}
                    </TableCell>
                    <TableCell>
                      {invoice.due_date
                        ? format(new Date(invoice.due_date), "PP")
                        : "-"}
                    </TableCell>
                    <TableCell>{getStatusBadge(invoice.status)}</TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2 flex-wrap">
                        {hasBalance && (
                          <>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleMpesaPayment(invoice)}
                              aria-label="Pay with M-Pesa"
                              data-testid="pay-with-mpesa-button"
                            >
                              <SmartphoneIcon className="h-4 w-4 mr-1" />
                              Pay with M-Pesa
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleStripePayment(invoice)}
                              aria-label="Pay with Card"
                              data-testid="pay-with-card-button"
                            >
                              <CreditCardIcon className="h-4 w-4 mr-1" />
                              Pay with Card
                            </Button>
                          </>
                        )}
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label="View invoice"
                          onClick={() => navigate(`/invoice/${invoice.id}`)}
                        >
                          <VisibilityIcon className="h-4 w-4" aria-hidden="true" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label="Download invoice"
                          onClick={() => {
                            generateInvoicePDF.mutate(invoice.id, {
                              onSuccess: () => {
                                toast({
                                  title: "Success",
                                  description: "Invoice PDF generated successfully",
                                });
                              },
                              onError: (error: Error) => {
                                toast({
                                  title: "Error",
                                  description:
                                    error.message ||
                                    "Failed to generate invoice PDF",
                                  variant: "destructive",
                                });
                              },
                            });
                          }}
                        >
                          <DownloadIcon className="h-4 w-4" aria-hidden="true" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleDelete(invoice.id)}
                          aria-label="Delete invoice"
                        >
                          <DeleteIcon className="h-4 w-4" aria-hidden="true" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })
            ) : (
              <TableRow>
                <TableCell
                  colSpan={8}
                  className="p-0"
                >
                  <EmptyState
                    icon={DescriptionIcon}
                    title="No invoices found"
                    description="No invoices match your search criteria."
                    className="border-none"
                  />
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
      
      {/* Payment Dialogs */}
      {selectedInvoice && (
        <>
          <MpesaPaymentDialog
            open={mpesaDialogOpen}
            onOpenChange={setMpesaDialogOpen}
            invoice={selectedInvoice}
            balance={selectedInvoice.total_amount - selectedInvoice.paid_amount}
          />
          <StripePaymentDialog
            open={stripeDialogOpen}
            onOpenChange={setStripeDialogOpen}
            invoice={selectedInvoice}
            balance={selectedInvoice.total_amount - selectedInvoice.paid_amount}
          />
        </>
      )}
    </div>
  );
}
