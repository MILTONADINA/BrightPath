import { Card } from "@/components/ui/card";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import DownloadIcon from "@mui/icons-material/Download";
import VisibilityIcon from "@mui/icons-material/Visibility";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { format } from "date-fns";

interface PaymentCardProps {
  payment: {
    id: string;
    amount: number;
    method: string;
    payment_date?: string;
    created_at?: string;
    idempotency_key?: string | null;
    invoices?: {
      invoice_number?: string;
      students?: {
        admission_number?: string;
        profiles?: {
          full_name?: string | null;
        } | null;
      } | null;
    } | null;
  };
  onView?: (id: string) => void;
  onDownload?: (id: string) => void;
}

export function PaymentCard({ payment, onView, onDownload }: PaymentCardProps) {
  const paymentDate = payment.payment_date || payment.created_at;
  const studentName = payment.invoices?.students?.profiles?.full_name;
  const admissionNumber = payment.invoices?.students?.admission_number;
  const invoiceNumber = payment.invoices?.invoice_number;

  return (
    <Card className="p-4 sm:p-5 hover:shadow-md transition-shadow">
      <div className="space-y-3 sm:space-y-4">
        {/* Header */}
        <div className="flex items-start justify-between">
          <div className="flex-1 min-w-0">
            <h3 className="font-semibold text-lg sm:text-xl text-primary">
              ${payment.amount.toLocaleString()}
            </h3>
            {invoiceNumber && (
              <p className="text-sm text-muted-foreground mt-1">
                Invoice: {invoiceNumber}
              </p>
            )}
          </div>
          <Badge variant="outline" className="shrink-0">
            {payment.method}
          </Badge>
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

        {/* Payment Date */}
        {paymentDate && (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <CalendarTodayIcon className="h-4 w-4 shrink-0" />
            <span>{format(new Date(paymentDate), "PP")}</span>
          </div>
        )}

        {/* Reference */}
        {payment.idempotency_key && (
          <div className="text-xs text-muted-foreground font-mono bg-muted p-2 rounded">
            Ref: {payment.idempotency_key}
          </div>
        )}

        {/* Actions */}
        <div className="flex gap-2 pt-2 border-t">
          {onView && (
            <Button
              size="sm"
              variant="outline"
              className="flex-1 min-h-[44px] touch-manipulation"
              onClick={() => onView(payment.id)}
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
              onClick={() => onDownload(payment.id)}
            >
              <DownloadIcon className="h-4 w-4 sm:mr-2" />
              <span className="hidden sm:inline">Download</span>
            </Button>
          )}
        </div>
      </div>
    </Card>
  );
}

