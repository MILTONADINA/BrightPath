import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatCurrency } from "@/lib/utils";

type BadgeVariant = "default" | "secondary" | "destructive" | "outline";

export function InvoiceSummaryCard() {
  const summary: Array<{status: string; count: number; amount: number; color: BadgeVariant}> = [
    { status: "Paid", count: 234, amount: 890000, color: "default" },
    { status: "Pending", count: 89, amount: 420000, color: "secondary" },
    { status: "Overdue", count: 67, amount: 200000, color: "destructive" },
  ];

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-2xl sm:text-xl md:text-lg">Invoice Summary</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-4 sm:space-y-3">
          {summary.map((item) => (
            <div key={item.status} className="flex items-center justify-between p-5 sm:p-4 md:p-3 border rounded-lg">
              <div>
                <Badge variant={item.color} className="text-sm sm:text-xs">{item.status}</Badge>
                <p className="text-base sm:text-sm text-muted-foreground mt-2 sm:mt-1.5 md:mt-1">{item.count} invoices</p>
              </div>
              <p className="text-2xl sm:text-xl md:text-lg font-bold">{formatCurrency(item.amount)}</p>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
