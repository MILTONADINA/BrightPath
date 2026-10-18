import { useState } from "react";
import DescriptionIcon from "@mui/icons-material/Description";
import ErrorOutlineIcon from "@mui/icons-material/ErrorOutline";
import { useInvoices, useDeleteInvoice } from "@/hooks/useFees";
import { EmptyState } from "@/components/shared/EmptyState";
import { InvoicesDesktopTable } from "./InvoicesDesktopTable";
import { useToast } from "@/hooks/useToast";
import { useIsMobile } from "@/hooks/useMobile";
import { useNavigate } from "react-router-dom";
import { InvoiceCard } from "./InvoiceCard";
import { useGenerateInvoicePDF } from "@/hooks/usePdf";
import { MpesaPaymentDialog } from "@/components/fees/MpesaPaymentDialog";
import { StripePaymentDialog } from "@/components/fees/StripePaymentDialog";
import { Invoice } from "@/types/common";
import { Box } from "@mui/material";
import { prodConsole } from "@/lib/production-logger";
import { deriveStoredFeeBalance } from '@/lib/fee-currency';
import { compareExactMoney } from '@/lib/exact-money';
import { InvoiceContinuationControls } from './InvoiceContinuationControls';

interface InvoicesTableProps {
  searchQuery: string;
  /**
   * Optional status pre-filter (e.g. "overdue") driven by contextual deep-links
   * such as the Principal dashboard "View overdue fees" drill-down. When set,
   * only invoices whose status matches are shown. Backward compatible: when
   * omitted, all statuses are shown (prior behaviour).
   */
  statusFilter?: string;
}

export default function InvoicesTable({ searchQuery, statusFilter }: InvoicesTableProps) {
  const { toast } = useToast();
  const isMobile = useIsMobile();
  const navigate = useNavigate();
  const generateInvoicePDF = useGenerateInvoicePDF();

  const {
    data: allInvoices = [],
    isLoading,
    isError,
    refetch,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage,
    loadMoreError,
    restartFromFirstPage,
    snapshotConflict,
  } = useInvoices(statusFilter ? { status: statusFilter } : undefined);
  const { mutate: deleteInvoice } = useDeleteInvoice();

  // Payment dialog state
  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | null>(null);
  const [mpesaDialogOpen, setMpesaDialogOpen] = useState(false);
  const [stripeDialogOpen, setStripeDialogOpen] = useState(false);
  const selectedBalance = selectedInvoice
    ? deriveStoredFeeBalance(selectedInvoice.total_amount, selectedInvoice.paid_amount)
    : null;

  // Client-side filtering
  const normalizedStatus = statusFilter?.trim().toLowerCase();
  const invoices = allInvoices.filter((invoice) => {
    if (normalizedStatus && (invoice.status || "").toLowerCase() !== normalizedStatus) {
      return false;
    }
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
        prodConsole.error(error);
        toast({
          title: "Error deleting invoice",
          variant: "destructive",
        });
      }
    });
  };

  if (isLoading) {
    return <Box sx={{ textAlign: 'center', py: 4 }}>Loading invoices...</Box>;
  }

  if (isError) {
    return (
      <EmptyState
        icon={ErrorOutlineIcon}
        title="Couldn't load invoices"
        description="Something went wrong while fetching invoices. This is a load error, not an empty list — please try again."
        actionLabel="Retry"
        onAction={() => { void refetch(); }}
      />
    );
  }

  // Helper to convert invoice to Invoice type
  const convertToInvoice = (inv: typeof allInvoices[0]): Invoice => {
    return {
      id: inv.id,
      invoice_number: inv.invoice_number,
      student_id: inv.student_id,
      term_id: inv.term_id || "",
      total_amount: inv.total_amount,
      paid_amount: inv.paid_amount,
      currency: inv.currency,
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
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
          {invoices?.map((invoice) => {
            const balance = deriveStoredFeeBalance(invoice.total_amount, invoice.paid_amount);
            const hasBalance = compareExactMoney(balance, '0.00') === 1 && invoice.status !== "paid" && invoice.status !== "cancelled";

            return (
              <InvoiceCard
                key={invoice.id}
                invoice={{
                  ...invoice,
                  balance: balance ?? '0.00'
                }}
                onView={(id) => {
                  void navigate(`/invoice/${id}`); // void: navigate does not reject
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
        </Box>
        <InvoiceContinuationControls fetchNextPage={fetchNextPage} hasNextPage={hasNextPage} isFetchingNextPage={isFetchingNextPage} loadMoreError={loadMoreError} restartFromFirstPage={restartFromFirstPage} snapshotConflict={snapshotConflict} />

        {/* Payment Dialogs */}
        {selectedInvoice && (
          <>
            <MpesaPaymentDialog
              open={mpesaDialogOpen}
              onOpenChange={setMpesaDialogOpen}
              invoice={selectedInvoice}
              balance={selectedBalance ?? '0.00'}
            />
            <StripePaymentDialog
              open={stripeDialogOpen}
              onOpenChange={setStripeDialogOpen}
              invoice={selectedInvoice}
              balance={selectedBalance ?? '0.00'}
            />
          </>
        )}
      </>
    );
  }

  // Desktop table view
  return (
    <Box sx={{ border: 1, borderColor: 'divider', borderRadius: 2, overflow: 'hidden' }}>
      <InvoicesDesktopTable
        invoices={invoices}
        onDelete={handleDelete}
        onView={(id) => { void navigate(`/invoice/${id}`); }}
        onDownload={(id) => {
          generateInvoicePDF.mutate(id, {
            onSuccess: () => {
              toast({ title: "Success", description: "Invoice PDF generated successfully" });
            },
            onError: (error: Error) => {
              toast({ title: "Error", description: error.message || "Failed to generate invoice PDF", variant: "destructive" });
            },
          });
        }}
        onMpesaPayment={handleMpesaPayment}
        onStripePayment={handleStripePayment}
      />
      <InvoiceContinuationControls fetchNextPage={fetchNextPage} hasNextPage={hasNextPage} isFetchingNextPage={isFetchingNextPage} loadMoreError={loadMoreError} restartFromFirstPage={restartFromFirstPage} snapshotConflict={snapshotConflict} />

      {/* Payment Dialogs */}
      {selectedInvoice && (
        <>
          <MpesaPaymentDialog
            open={mpesaDialogOpen}
            onOpenChange={setMpesaDialogOpen}
            invoice={selectedInvoice}
            balance={selectedBalance ?? '0.00'}
          />
          <StripePaymentDialog
            open={stripeDialogOpen}
            onOpenChange={setStripeDialogOpen}
            invoice={selectedInvoice}
            balance={selectedBalance ?? '0.00'}
          />
        </>
      )}
    </Box>
  );
}
