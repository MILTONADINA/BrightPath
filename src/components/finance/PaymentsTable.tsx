import { useState } from "react";
import DownloadIcon from "@mui/icons-material/Download";
import VisibilityIcon from "@mui/icons-material/Visibility";
import { usePayments } from "@/hooks/useFees";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { format } from "date-fns";
import { useIsMobile } from "@/hooks/useMobile";
import { PaymentCard } from "./PaymentCard";
import { useGenerateReceiptPDF, type Payment } from "@/hooks/useFees";
import { useToast } from "@/hooks/useToast";
import { Box } from "@mui/material";
import {
  PAYMENT_METHODS,
} from "@/lib/constants/finance";

interface PaymentsTableProps {
  searchQuery: string;
}

export default function PaymentsTable({ searchQuery }: PaymentsTableProps) {
  const isMobile = useIsMobile();
  const { toast } = useToast();
  const generateReceiptPDF = useGenerateReceiptPDF();
  const [selectedPayment, setSelectedPayment] =
    useState<Payment | null>(null);
  const [isViewDialogOpen, setIsViewDialogOpen] = useState(false);

  const { data: allPayments = [], isLoading } = usePayments();

  // Client-side filtering
  const payments = allPayments.filter((payment) => {
    if (!searchQuery) return true;
    const searchLower = searchQuery.toLowerCase();
    return (
      payment.invoices?.invoice_number?.toLowerCase().includes(searchLower) ||
      `${payment.students?.first_name} ${payment.students?.last_name}`.toLowerCase().includes(searchLower) ||
      payment.invoices?.student_id?.toLowerCase().includes(searchLower)
    );
  });

  const getMethodBadge = (method: string | null) => {
    if (!method) return <Badge variant="outline">-</Badge>;
    const label =
      PAYMENT_METHODS.find((m) => m.value === method)?.label || method;
    return <Badge variant="outline">{label}</Badge>;
  };

  if (isLoading) {
    return <Box sx={{ textAlign: 'center', py: 4 }}>Loading payments...</Box>;
  }

  // Mobile card view
  if (isMobile) {
    return (
      <>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
          {payments?.map((payment) => (
            <PaymentCard
              key={payment.id}
              payment={{
                ...payment,
                method: payment.payment_method || 'Unknown'
              }}
              onView={(id) => {
                const payment = payments?.find((p) => p.id === id);
                if (payment) {
                  setSelectedPayment(payment);
                  setIsViewDialogOpen(true);
                }
              }}
              onDownload={(id) => {
                generateReceiptPDF.mutate(
                  { paymentId: id },
                  {
                    onSuccess: () => {
                      toast({
                        title: "Success",
                        description: "Receipt PDF generated successfully",
                      });
                    },
                    onError: (error: Error) => {
                      toast({
                        title: "Error",
                        description:
                          error.message || "Failed to generate receipt PDF",
                        variant: "destructive",
                      });
                    },
                  }
                );
              }}
            />
          ))}
          {(!payments || payments.length === 0) && (
            <Box sx={{ textAlign: 'center', py: 6, border: 1, borderColor: 'divider', borderRadius: 2 }}>
              <Box component="p" sx={{ color: 'text.secondary' }}>No payments found</Box>
            </Box>
          )}
        </Box>
        {selectedPayment && (
          <Dialog open={isViewDialogOpen} onOpenChange={setIsViewDialogOpen}>
            <DialogContent sx={{ maxWidth: '2xl', maxHeight: '90vh', overflowY: 'auto' }}>
              <DialogHeader>
                <DialogTitle>Payment Details</DialogTitle>
                <DialogDescription>
                  View payment information and download receipt
                </DialogDescription>
              </DialogHeader>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 2 }}>
                  <div>
                    <Box component="p" sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>
                      Payment Amount
                    </Box>
                    <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'primary.main' }}>
                      ${selectedPayment.amount.toLocaleString()}
                    </Box>
                  </div>
                  <div>
                    <Box component="p" sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>
                      Payment Method
                    </Box>
                    <Box component="p" sx={{ fontSize: '1.125rem', fontWeight: 600 }}>
                      {selectedPayment.payment_method}
                    </Box>
                  </div>
                </Box>
                <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 2 }}>
                  <div>
                    <Box component="p" sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>
                      Payment Date
                    </Box>
                    <Box component="p" sx={{ fontSize: '1rem' }}>
                      {selectedPayment.payment_date ||
                        selectedPayment.created_at
                        ? format(
                          new Date(
                            selectedPayment.payment_date ||
                            selectedPayment.created_at
                          ),
                          "PPp"
                        )
                        : "-"}
                    </Box>
                  </div>
                  <div>
                    <Box component="p" sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>
                      Status
                    </Box>
                    <Badge variant="outline">
                      {selectedPayment.status || "Completed"}
                    </Badge>
                  </div>
                </Box>
                {selectedPayment.invoices?.invoice_number && (
                  <div>
                    <Box component="p" sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>
                      Invoice Number
                    </Box>
                    <Box component="p" sx={{ fontSize: '1rem', fontWeight: 500 }}>
                      {selectedPayment.invoices.invoice_number}
                    </Box>
                  </div>
                )}
                {selectedPayment.invoices?.students?.profiles?.full_name && (
                  <div>
                    <Box component="p" sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>
                      Student
                    </Box>
                    <Box component="p" sx={{ fontSize: '1rem' }}>
                      {selectedPayment.students?.first_name} {selectedPayment.students?.last_name}
                    </Box>
                  </div>
                )}
                {selectedPayment.idempotency_key && (
                  <div>
                    <Box component="p" sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>
                      Transaction Reference
                    </Box>
                    <Box component="p" sx={{ fontFamily: 'monospace', fontSize: '0.875rem', bgcolor: 'grey.100', p: 1, borderRadius: 1 }}>
                      {selectedPayment.idempotency_key}
                    </Box>
                  </div>
                )}
                <Box sx={{ display: 'flex', gap: 1, pt: 2, borderTop: 1, borderColor: 'divider' }}>
                  <Button
                    onClick={() => {
                      generateReceiptPDF.mutate(
                        { paymentId: selectedPayment.id },
                        {
                          onSuccess: () => {
                            toast({
                              title: "Success",
                              description: "Receipt PDF generated successfully",
                            });
                          },
                          onError: (error: Error) => {
                            toast({
                              title: "Error",
                              description:
                                error.message ||
                                "Failed to generate receipt PDF",
                              variant: "destructive",
                            });
                          },
                        }
                      );
                    }}
                    sx={{ flex: 1 }}
                  >
                    <DownloadIcon sx={{ height: 16, width: 16, mr: 1 }} />
                    Download Receipt
                  </Button>
                </Box>
              </Box>
            </DialogContent>
          </Dialog>
        )}
      </>
    );
  }

  // Desktop table view
  return (
    <>
      <Box sx={{ border: 1, borderColor: 'divider', borderRadius: 2, overflow: 'hidden' }}>
        <Box sx={{ overflowX: 'auto' }}>
          <Table role="table" aria-label="Payments list">
            <TableHeader>
              <TableRow>
                <TableHead scope="col">Payment Date</TableHead>
                <TableHead scope="col">Student</TableHead>
                <TableHead scope="col">Invoice #</TableHead>
                <TableHead scope="col">Amount</TableHead>
                <TableHead scope="col">Method</TableHead>
                <TableHead scope="col">Reference</TableHead>
                <TableHead scope="col" sx={{ textAlign: 'right' }}>
                  Actions
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {payments?.map((payment) => (
                <TableRow key={payment.id}>
                  <TableCell>
                    {payment.created_at
                      ? format(new Date(payment.created_at), "PP")
                      : "-"}
                  </TableCell>
                  <TableCell>
                    {payment.students?.first_name} {payment.students?.last_name}
                  </TableCell>
                  <TableCell sx={{ fontWeight: 500 }}>
                    {payment.invoices?.invoice_number}
                  </TableCell>
                  <TableCell sx={{ fontWeight: 600 }}>
                    ${payment.amount.toLocaleString()}
                  </TableCell>
                  <TableCell>{getMethodBadge(payment.payment_method || "")}</TableCell>
                  <TableCell sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                    {payment.payment_reference || "-"}
                  </TableCell>
                  <TableCell sx={{ textAlign: 'right' }}>
                    <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1 }}>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label="View payment"
                        onClick={() => {
                          setSelectedPayment(payment);
                          setIsViewDialogOpen(true);
                        }}
                      >
                        <VisibilityIcon sx={{ height: 16, width: 16 }} aria-hidden="true" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label="Download payment receipt"
                        onClick={() => {
                          generateReceiptPDF.mutate(
                            { paymentId: payment.id },
                            {
                              onSuccess: () => {
                                toast({
                                  title: "Success",
                                  description:
                                    "Receipt PDF generated successfully",
                                });
                              },
                              onError: (error: Error) => {
                                toast({
                                  title: "Error",
                                  description:
                                    error.message ||
                                    "Failed to generate receipt PDF",
                                  variant: "destructive",
                                });
                              },
                            }
                          );
                        }}
                      >
                        <DownloadIcon sx={{ height: 16, width: 16 }} aria-hidden="true" />
                      </Button>
                    </Box>
                  </TableCell>
                </TableRow>
              ))}
              {payments?.length === 0 && (
                <TableRow>
                  <TableCell
                    colSpan={7}
                    sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}
                  >
                    No payments found
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </Box>
      </Box>
      {selectedPayment && (
        <Dialog open={isViewDialogOpen} onOpenChange={setIsViewDialogOpen}>
          <DialogContent sx={{ maxWidth: '2xl', maxHeight: '90vh', overflowY: 'auto' }}>
            <DialogHeader>
              <DialogTitle>Payment Details</DialogTitle>
              <DialogDescription>
                View payment information and download receipt
              </DialogDescription>
            </DialogHeader>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 2 }}>
                <div>
                  <Box component="p" sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>
                    Payment Amount
                  </Box>
                  <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'primary.main' }}>
                    ${selectedPayment.amount.toLocaleString()}
                  </Box>
                </div>
                <div>
                  <Box component="p" sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>
                    Payment Method
                  </Box>
                  <Box component="p" sx={{ fontSize: '1.125rem', fontWeight: 600 }}>
                    {selectedPayment.method}
                  </Box>
                </div>
              </Box>
              <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 2 }}>
                <div>
                  <Box component="p" sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>
                    Payment Date
                  </Box>
                  <Box component="p" sx={{ fontSize: '1rem' }}>
                    {selectedPayment.payment_date || selectedPayment.created_at
                      ? format(
                        new Date(
                          selectedPayment.payment_date ||
                          selectedPayment.created_at
                        ),
                        "PPp"
                      )
                      : "-"}
                  </Box>
                </div>
                <div>
                  <Box component="p" sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>
                    Status
                  </Box>
                  <Badge variant="outline">
                    {selectedPayment.status || "Completed"}
                  </Badge>
                </div>
              </Box>
              {selectedPayment.invoices?.invoice_number && (
                <div>
                  <Box component="p" sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>
                    Invoice Number
                  </Box>
                  <Box component="p" sx={{ fontSize: '1rem', fontWeight: 500 }}>
                    {selectedPayment.invoices.invoice_number}
                  </Box>
                </div>
              )}
              {selectedPayment.invoices?.students?.profiles?.full_name && (
                <div>
                  <Box component="p" sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>
                    Student
                  </Box>
                  <Box component="p" sx={{ fontSize: '1rem' }}>
                    {selectedPayment.invoices.students.profiles.full_name}
                    {selectedPayment.invoices.students.admission_number && (
                      <Box component="span" sx={{ fontSize: '0.875rem', color: 'text.secondary', ml: 1 }}>
                        (#{selectedPayment.invoices.students.admission_number})
                      </Box>
                    )}
                  </Box>
                </div>
              )}
              {selectedPayment.payment_reference && (
                <div>
                  <Box component="p" sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>
                    Transaction Reference
                  </Box>
                  <Box component="p" sx={{ fontFamily: 'monospace', fontSize: '0.875rem', bgcolor: 'grey.100', p: 1, borderRadius: 1 }}>
                    {selectedPayment.payment_reference}
                  </Box>
                </div>
              )}
              <Box sx={{ display: 'flex', gap: 1, pt: 2, borderTop: 1, borderColor: 'divider' }}>
                <Button
                  onClick={() => {
                    generateReceiptPDF.mutate(
                      { paymentId: selectedPayment.id },
                      {
                        onSuccess: () => {
                          toast({
                            title: "Success",
                            description: "Receipt PDF generated successfully",
                          });
                        },
                        onError: (error: Error) => {
                          toast({
                            title: "Error",
                            description:
                              error.message || "Failed to generate receipt PDF",
                            variant: "destructive",
                          });
                        },
                      }
                    );
                  }}
                  sx={{ flex: 1 }}
                >
                  <DownloadIcon sx={{ height: 16, width: 16, mr: 1 }} />
                  Download Receipt
                </Button>
              </Box>
            </Box>
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}
