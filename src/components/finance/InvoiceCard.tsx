import { Card } from "@/components/ui/card";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import CreditCardIcon from "@mui/icons-material/CreditCard";
import DeleteIcon from "@mui/icons-material/Delete";
import DownloadIcon from "@mui/icons-material/Download";
import SmartphoneIcon from "@mui/icons-material/Smartphone";
import VisibilityIcon from "@mui/icons-material/Visibility";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { format } from "date-fns";
import { INVOICE_STATUS } from "@/lib/constants/finance";

interface InvoiceCardProps {
  invoice: {
    id: string;
    invoice_number: string | null;
    total_amount: number;
    paid_amount: number | null;
    balance: number;
    due_date?: string;
    status: string;
    students?: {
      admission_number?: string;
      profiles?: {
        full_name?: string | null;
      } | null;
    } | null;
  };
  onView?: (id: string) => void;
  onDelete?: (id: string) => void;
  onDownload?: (id: string) => void;
  onMpesaPayment?: () => void;
  onStripePayment?: () => void;
}

export function InvoiceCard({
  invoice,
  onView,
  onDelete,
  onDownload,
  onMpesaPayment,
  onStripePayment,
}: InvoiceCardProps) {
  const hasBalance = invoice.balance > 0 && invoice.status !== "paid" && invoice.status !== "cancelled";
  const studentName = invoice.students?.profiles?.full_name;
  const admissionNumber = invoice.students?.admission_number;

  const getStatusBadge = (status: string) => {
    const variants: Record<
      string,
      "default" | "secondary" | "destructive" | "outline"
    > = {
      [INVOICE_STATUS.PAID]: "default",
      [INVOICE_STATUS.PARTIAL]: "secondary",
      [INVOICE_STATUS.PENDING]: "outline",
      [INVOICE_STATUS.OVERDUE]: "destructive",
    };
    return <Badge variant={variants[status] || "outline"}>{status}</Badge>;
  };

  return (
    <Card className="p-4 sm:p-5 hover:shadow-md transition-shadow">
      <div className="space-y-3 sm:space-y-4">
        {/* Header */}
        <div className="flex items-start justify-between">
          <div className="flex-1 min-w-0">
            <h3 className="font-semibold text-base sm:text-lg">
              {invoice.invoice_number}
            </h3>
            <p className="text-lg sm:text-xl font-bold text-primary mt-1">
              ${invoice.total_amount.toLocaleString()}
            </p>
          </div>
          {getStatusBadge(invoice.status)}
        </div>

        {/* Student Info */}
        {studentName && (
          <div className="space-y-1">
            <p className="font-medium text-sm sm:text-base">{studentName}</p>
            {admissionNumber && (
              <p className="text-xs sm:text-sm text-muted-foreground">
                #{admissionNumber}
              </p>
            )}
          </div>
        )}

        {/* Payment Details */}
        <div className="space-y-2 text-sm">
          <div className="flex justify-between">
            <span className="text-muted-foreground">Paid:</span>
            <span className="font-medium">
              ${(invoice.paid_amount ?? 0).toLocaleString()}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Balance:</span>
            <span
              className={`font-medium ${
                invoice.balance > 0 ? "text-destructive" : "text-success"
              }`}
            >
              ${invoice.balance.toLocaleString()}
            </span>
          </div>
        </div>

        {/* Due Date */}
        {invoice.due_date && (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <CalendarTodayIcon className="h-4 w-4 shrink-0" />
            <span>Due: {format(new Date(invoice.due_date), "PP")}</span>
          </div>
        )}

        {/* Payment Actions */}
        {hasBalance && (onMpesaPayment || onStripePayment) && (
          <div className="flex gap-2 pt-2 border-t">
            {onMpesaPayment && (
              <Button
                size="sm"
                className="flex-1 min-h-[44px] touch-manipulation"
                onClick={onMpesaPayment}
              >
                <SmartphoneIcon className="h-4 w-4 sm:mr-2" />
                <span className="hidden sm:inline">Pay with M-Pesa</span>
                <span className="sm:hidden">M-Pesa</span>
              </Button>
            )}
            {onStripePayment && (
              <Button
                size="sm"
                variant="outline"
                className="flex-1 min-h-[44px] touch-manipulation"
                onClick={onStripePayment}
              >
                <CreditCardIcon className="h-4 w-4 sm:mr-2" />
                <span className="hidden sm:inline">Pay with Card</span>
                <span className="sm:hidden">Card</span>
              </Button>
            )}
          </div>
        )}

        {/* Actions */}
        <div className="flex gap-2 pt-2 border-t">
          {onView && (
            <Button
              size="sm"
              variant="outline"
              className="flex-1 min-h-[44px] touch-manipulation"
              onClick={() => onView(invoice.id)}
            >
              <VisibilityIcon className="h-4 w-4 sm:mr-2" />
              <span className="hidden sm:inline">View</span>
            </Button>
          )}
          {onDownload && (
            <Button
              size="sm"
              variant="outline"
              className="flex-1 min-h-[44px] touch-manipulation"
              onClick={() => onDownload(invoice.id)}
            >
              <DownloadIcon className="h-4 w-4 sm:mr-2" />
              <span className="hidden sm:inline">Download</span>
            </Button>
          )}
          {onDelete && (
            <Button
              size="sm"
              variant="outline"
              className="min-h-[44px] touch-manipulation"
              onClick={() => onDelete(invoice.id)}
            >
              <DeleteIcon className="h-4 w-4" />
            </Button>
          )}
        </div>
      </div>
    </Card>
  );
}
