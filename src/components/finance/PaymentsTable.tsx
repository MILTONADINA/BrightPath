import { useState } from "react";
import DownloadIcon from "@mui/icons-material/Download";
import VisibilityIcon from "@mui/icons-material/Visibility";
import { usePayments, Payment } from "@/hooks/use-finance";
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
import { useIsMobile } from "@/hooks/use-mobile";
import { PaymentCard } from "./PaymentCard";
import { useGenerateReceiptPDF } from "@/hooks/useFees";
import { useToast } from "@/hooks/use-toast";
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

  const { payments: allPayments, isLoading } = usePayments();

  // Client-side filtering
  const payments = allPayments.filter((payment) => {
    if (!searchQuery) return true;
    const searchLower = searchQuery.toLowerCase();
    return (
      payment.invoices?.invoice_number?.toLowerCase().includes(searchLower) ||
      payment.students?.profiles?.full_name?.toLowerCase().includes(searchLower) ||
      payment.students?.admission_number?.toLowerCase().includes(searchLower)
    );
  });

  const getMethodBadge = (method: string | null) => {
    if (!method) return <Badge variant="outline">-</Badge>;
    const label =
      PAYMENT_METHODS.find((m) => m.value === method)?.label || method;
    return <Badge variant="outline">{label}</Badge>;
  };

  if (isLoading) {
    return <div className="text-center py-8">Loading payments...</div>;
  }

  // Mobile card view
  if (isMobile) {
    return (
      <>
        <div className="space-y-3">
          {payments?.map((payment) => (
            <PaymentCard
              key={payment.id}
              payment={{
                ...payment,
                method: payment.method || 'Unknown'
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
            <div className="text-center py-12 border rounded-lg">
              <p className="text-muted-foreground">No payments found</p>
            </div>
          )}
        </div>
        {selectedPayment && (
          <Dialog open={isViewDialogOpen} onOpenChange={setIsViewDialogOpen}>
            <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>Payment Details</DialogTitle>
                <DialogDescription>
                  View payment information and download receipt
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">
                      Payment Amount
                    </p>
                    <p className="text-2xl font-bold text-primary">
                      ${selectedPayment.amount.toLocaleString()}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">
                      Payment Method
                    </p>
                    <p className="text-lg font-semibold">
                      {selectedPayment.method}
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">
                      Payment Date
                    </p>
                    <p className="text-base">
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
                    </p>
                  </div>
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">
                      Status
                    </p>
                    <Badge variant="outline">
                      {selectedPayment.status || "Completed"}
                    </Badge>
                  </div>
                </div>
                {selectedPayment.invoices?.invoice_number && (
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">
                      Invoice Number
                    </p>
                    <p className="text-base font-medium">
                      {selectedPayment.invoices.invoice_number}
                    </p>
                  </div>
                )}
                {selectedPayment.invoices?.students?.profiles?.full_name && (
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">
                      Student
                    </p>
                    <p className="text-base">
                      {selectedPayment.invoices.students.profiles.full_name}
                      {selectedPayment.invoices.students.admission_number && (
                        <span className="text-sm text-muted-foreground ml-2">
                          (#{selectedPayment.invoices.students.admission_number}
                          )
                        </span>
                      )}
                    </p>
                  </div>
                )}
                {selectedPayment.idempotency_key && (
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">
                      Transaction Reference
                    </p>
                    <p className="font-mono text-sm bg-muted p-2 rounded">
                      {selectedPayment.idempotency_key}
                    </p>
                  </div>
                )}
                <div className="flex gap-2 pt-4 border-t">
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
                    className="flex-1"
                  >
                    <DownloadIcon className="h-4 w-4 mr-2" />
                    Download Receipt
                  </Button>
                </div>
              </div>
            </DialogContent>
          </Dialog>
        )}
      </>
    );
  }

  // Desktop table view
  return (
    <>
      <div className="border rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <Table role="table" aria-label="Payments list">
            <TableHeader>
              <TableRow>
                <TableHead scope="col">Payment Date</TableHead>
                <TableHead scope="col">Student</TableHead>
                <TableHead scope="col">Invoice #</TableHead>
                <TableHead scope="col">Amount</TableHead>
                <TableHead scope="col">Method</TableHead>
                <TableHead scope="col">Reference</TableHead>
                <TableHead scope="col" className="text-right">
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
                    {payment.invoices?.students?.profiles?.full_name}
                    <br />
                    <span className="text-xs text-muted-foreground">
                      {payment.invoices?.students?.admission_number}
                    </span>
                  </TableCell>
                  <TableCell className="font-medium">
                    {payment.invoices?.invoice_number}
                  </TableCell>
                  <TableCell className="font-semibold">
                    ${payment.amount.toLocaleString()}
                  </TableCell>
                  <TableCell>{getMethodBadge(payment.method || "")}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {payment.idempotency_key || "-"}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-2">
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label="View payment"
                        onClick={() => {
                          setSelectedPayment(payment);
                          setIsViewDialogOpen(true);
                        }}
                      >
                        <VisibilityIcon className="h-4 w-4" aria-hidden="true" />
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
                        <DownloadIcon className="h-4 w-4" aria-hidden="true" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
              {payments?.length === 0 && (
                <TableRow>
                  <TableCell
                    colSpan={7}
                    className="text-center py-8 text-muted-foreground"
                  >
                    No payments found
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </div>
      {selectedPayment && (
        <Dialog open={isViewDialogOpen} onOpenChange={setIsViewDialogOpen}>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Payment Details</DialogTitle>
              <DialogDescription>
                View payment information and download receipt
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">
                    Payment Amount
                  </p>
                  <p className="text-2xl font-bold text-primary">
                    ${selectedPayment.amount.toLocaleString()}
                  </p>
                </div>
                <div>
                  <p className="text-sm font-medium text-muted-foreground">
                    Payment Method
                  </p>
                  <p className="text-lg font-semibold">
                    {selectedPayment.method}
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">
                    Payment Date
                  </p>
                  <p className="text-base">
                    {selectedPayment.payment_date || selectedPayment.created_at
                      ? format(
                        new Date(
                          selectedPayment.payment_date ||
                          selectedPayment.created_at
                        ),
                        "PPp"
                      )
                      : "-"}
                  </p>
                </div>
                <div>
                  <p className="text-sm font-medium text-muted-foreground">
                    Status
                  </p>
                  <Badge variant="outline">
                    {selectedPayment.status || "Completed"}
                  </Badge>
                </div>
              </div>
              {selectedPayment.invoices?.invoice_number && (
                <div>
                  <p className="text-sm font-medium text-muted-foreground">
                    Invoice Number
                  </p>
                  <p className="text-base font-medium">
                    {selectedPayment.invoices.invoice_number}
                  </p>
                </div>
              )}
              {selectedPayment.invoices?.students?.profiles?.full_name && (
                <div>
                  <p className="text-sm font-medium text-muted-foreground">
                    Student
                  </p>
                  <p className="text-base">
                    {selectedPayment.invoices.students.profiles.full_name}
                    {selectedPayment.invoices.students.admission_number && (
                      <span className="text-sm text-muted-foreground ml-2">
                        (#{selectedPayment.invoices.students.admission_number})
                      </span>
                    )}
                  </p>
                </div>
              )}
              {selectedPayment.idempotency_key && (
                <div>
                  <p className="text-sm font-medium text-muted-foreground">
                    Transaction Reference
                  </p>
                  <p className="font-mono text-sm bg-muted p-2 rounded">
                    {selectedPayment.idempotency_key}
                  </p>
                </div>
              )}
              <div className="flex gap-2 pt-4 border-t">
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
                  className="flex-1"
                >
                  <DownloadIcon className="h-4 w-4 mr-2" />
                  Download Receipt
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}
