import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { formatCurrency } from "@/lib/utils";
import { DollarSign, TrendingUp, AlertCircle } from "lucide-react";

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
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
      <Card>
        <CardHeader className="pb-2">
          <div className="flex items-center gap-2">
            <DollarSign className="h-4 w-4 text-primary" />
            <p className="text-sm text-muted-foreground">Total Invoiced</p>
          </div>
        </CardHeader>
        <CardContent>
          <p className="text-2xl font-bold">{formatCurrency(totalAmount)}</p>
          <p className="text-xs text-muted-foreground">
            {invoiceCount} invoices
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <div className="flex items-center gap-2">
            <TrendingUp className="h-4 w-4 text-success" />
            <p className="text-sm text-muted-foreground">Collected</p>
          </div>
        </CardHeader>
        <CardContent>
          <p className="text-2xl font-bold text-success">
            {formatCurrency(paidAmount)}
          </p>
          <Progress value={collectionRate} className="mt-2 h-2" />
          <p className="text-xs text-muted-foreground mt-1">
            {collectionRate.toFixed(1)}% collection rate
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 text-destructive" />
            <p className="text-sm text-muted-foreground">Outstanding</p>
          </div>
        </CardHeader>
        <CardContent>
          <p className="text-2xl font-bold text-destructive">
            {formatCurrency(outstandingAmount)}
          </p>
          <p className="text-xs text-muted-foreground">
            Pending collection
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 text-warning" />
            <p className="text-sm text-muted-foreground">Overdue</p>
          </div>
        </CardHeader>
        <CardContent>
          <p className="text-2xl font-bold text-warning">{overdueCount}</p>
          <Badge variant="destructive" className="mt-2">
            Action Required
          </Badge>
        </CardContent>
      </Card>
    </div>
  );
}
