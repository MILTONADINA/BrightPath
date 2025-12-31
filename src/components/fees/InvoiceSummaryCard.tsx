import { Card, CardContent, CardHeader } from "@/components/ui/card";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import ErrorIcon from "@mui/icons-material/Error";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { formatCurrency } from "@/lib/utils";

interface InvoiceSummaryCardProps {
  totalAmount: number;
  paidAmount: number;
  invoiceCount: number;
  overdueCount: number;
}

export function InvoiceSummaryCard({
  totalAmount,
  paidAmount,
  invoiceCount,
  overdueCount,
}: InvoiceSummaryCardProps) {
  const outstandingAmount = totalAmount - paidAmount;
  const collectionRate = totalAmount > 0 ? (paidAmount / totalAmount) * 100 : 0;

  return (
    <div className="grid gap-5 sm:gap-4 md:grid-cols-2 lg:grid-cols-4">
      <Card>
        <CardHeader className="pb-3 sm:pb-2">
          <div className="flex items-center gap-3 sm:gap-2">
            <AttachMoneyIcon className="h-6 w-6 sm:h-5 sm:w-5 md:h-4 md:w-4 text-primary shrink-0" />
            <p className="text-base sm:text-sm text-muted-foreground">Total Invoiced</p>
          </div>
        </CardHeader>
        <CardContent>
          <p className="text-3xl sm:text-2xl md:text-xl lg:text-lg font-bold">{formatCurrency(totalAmount)}</p>
          <p className="text-sm sm:text-xs text-muted-foreground mt-2 sm:mt-1">
            {invoiceCount} invoices
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3 sm:pb-2">
          <div className="flex items-center gap-3 sm:gap-2">
            <TrendingUpIcon className="h-6 w-6 sm:h-5 sm:w-5 md:h-4 md:w-4 text-success shrink-0" />
            <p className="text-base sm:text-sm text-muted-foreground">Collected</p>
          </div>
        </CardHeader>
        <CardContent>
          <p className="text-3xl sm:text-2xl md:text-xl lg:text-lg font-bold text-success">
            {formatCurrency(paidAmount)}
          </p>
          <Progress value={collectionRate} className="mt-3 sm:mt-2 h-3 sm:h-2.5 md:h-2" />
          <p className="text-sm sm:text-xs text-muted-foreground mt-2 sm:mt-1">
            {collectionRate.toFixed(1)}% collection rate
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3 sm:pb-2">
          <div className="flex items-center gap-3 sm:gap-2">
            <ErrorIcon className="h-6 w-6 sm:h-5 sm:w-5 md:h-4 md:w-4 text-destructive shrink-0" />
            <p className="text-base sm:text-sm text-muted-foreground">Outstanding</p>
          </div>
        </CardHeader>
        <CardContent>
          <p className="text-3xl sm:text-2xl md:text-xl lg:text-lg font-bold text-destructive">
            {formatCurrency(outstandingAmount)}
          </p>
          <p className="text-sm sm:text-xs text-muted-foreground mt-2 sm:mt-1">
            Pending collection
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3 sm:pb-2">
          <div className="flex items-center gap-3 sm:gap-2">
            <ErrorIcon className="h-6 w-6 sm:h-5 sm:w-5 md:h-4 md:w-4 text-warning shrink-0" />
            <p className="text-base sm:text-sm text-muted-foreground">Overdue</p>
          </div>
        </CardHeader>
        <CardContent>
          <p className="text-3xl sm:text-2xl md:text-xl lg:text-lg font-bold text-warning">{overdueCount}</p>
          <Badge variant="destructive" className="mt-3 sm:mt-2 text-sm sm:text-xs">
            Action Required
          </Badge>
        </CardContent>
      </Card>
    </div>
  );
}
