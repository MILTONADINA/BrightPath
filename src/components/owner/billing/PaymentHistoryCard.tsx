import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import CheckIcon from "@mui/icons-material/Check";
import CloseIcon from "@mui/icons-material/Close";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { format } from "date-fns";
import { Payment, PaymentWithInvoice } from "@/types/common";

export function PaymentHistoryCard({ payments }: { payments: Payment[] }) {
  const getStatusIcon = (status: string) => {
    switch (status) {
      case "completed":
        return <CheckIcon className="h-4 w-4 text-green-600" />;
      case "failed":
        return <CloseIcon className="h-4 w-4 text-red-600" />;
      case "pending":
        return <AccessTimeIcon className="h-4 w-4 text-orange-600" />;
      default:
        return null;
    }
  };

  const getPaymentMethodLabel = (method: string) => {
    const labels: Record<string, string> = {
      mpesa: "M-Pesa",
      bank_transfer: "Bank Transfer",
      card: "Card",
      cash: "Cash",
      check: "Check",
    };
    return labels[method] || method;
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle>Payment History</CardTitle>
            <CardDescription>All subscription payments</CardDescription>
          </div>
          <AttachMoneyIcon className="h-7 w-7 sm:h-6 sm:w-6 md:h-5 md:w-5 text-muted-foreground" />
        </div>
      </CardHeader>

      <CardContent>
        <div className="rounded-md border overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="text-base sm:text-sm">Date</TableHead>
                <TableHead className="text-base sm:text-sm">Reference</TableHead>
                <TableHead className="text-base sm:text-sm">Method</TableHead>
                <TableHead className="text-base sm:text-sm">Amount</TableHead>
                <TableHead className="text-base sm:text-sm">Status</TableHead>
                <TableHead className="text-base sm:text-sm">Transaction</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {payments.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center text-muted-foreground text-base sm:text-sm py-8 sm:py-6">
                    No payments found
                  </TableCell>
                </TableRow>
              ) : (
                payments.map((payment) => (
                  <TableRow key={payment.id}>
                    <TableCell className="text-base sm:text-sm">
                      {payment.paid_at
                        ? format(new Date(payment.paid_at), "MMM dd, yyyy")
                        : format(new Date(payment.created_at), "MMM dd, yyyy")}
                    </TableCell>
                    <TableCell className="font-medium text-base sm:text-sm">{payment.payment_reference}</TableCell>
                    <TableCell className="text-base sm:text-sm">{getPaymentMethodLabel((payment as PaymentWithInvoice).payment_method || payment.method)}</TableCell>
                    <TableCell className="text-base sm:text-sm">KES {payment.amount.toLocaleString()}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2 sm:gap-1.5">
                        {getStatusIcon(payment.status)}
                        <Badge variant={payment.status === "completed" ? "default" : "secondary"} className="text-sm sm:text-xs">
                          {payment.status}
                        </Badge>
                      </div>
                    </TableCell>
                    <TableCell className="text-base sm:text-sm text-muted-foreground">
                      {payment.transaction_ref || "-"}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}
