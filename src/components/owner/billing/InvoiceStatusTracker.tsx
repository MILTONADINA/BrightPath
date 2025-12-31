import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import CancelIcon from "@mui/icons-material/Cancel";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import DescriptionIcon from "@mui/icons-material/Description";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { BillingInvoice } from "@/types/common";

interface InvoiceStatusTrackerProps {
  invoices?: BillingInvoice[];
}

export function InvoiceStatusTracker({ invoices = [] }: InvoiceStatusTrackerProps) {
  const stats = {
    total: invoices.length,
    draft: invoices.filter((i) => i.status === "draft").length,
    pending: invoices.filter((i) => i.status === "pending").length,
    paid: invoices.filter((i) => i.status === "paid").length,
    overdue: invoices.filter((i) => i.status === "overdue").length,
    cancelled: invoices.filter((i) => i.status === "cancelled").length,
  };

  const statusItems = [
    {
      status: "draft",
      label: "Draft",
      count: stats.draft,
      icon: DescriptionIcon,
      color: "text-gray-600",
      bgColor: "bg-gray-100",
    },
    {
      status: "pending",
      label: "Pending",
      count: stats.pending,
      icon: AccessTimeIcon,
      color: "text-orange-600",
      bgColor: "bg-orange-100",
    },
    {
      status: "paid",
      label: "Paid",
      count: stats.paid,
      icon: CheckCircleIcon,
      color: "text-green-600",
      bgColor: "bg-green-100",
    },
    {
      status: "overdue",
      label: "Overdue",
      count: stats.overdue,
      icon: CancelIcon,
      color: "text-red-600",
      bgColor: "bg-red-100",
    },
  ];

  return (
    <Card>
      <CardHeader>
        <CardTitle>Invoice Status</CardTitle>
        <CardDescription>Current invoice distribution</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="grid grid-cols-4 gap-4">
          {statusItems.map((item) => {
            const Icon = item.icon;
            const percentage = stats.total > 0 ? (item.count / stats.total) * 100 : 0;

            return (
              <div key={item.status} className="space-y-2">
                <div className={`p-3 rounded-lg ${item.bgColor}`}>
                  <Icon className={`h-5 w-5 ${item.color}`} />
                </div>
                <div>
                  <p className="text-2xl font-bold">{item.count}</p>
                  <p className="text-sm text-muted-foreground">{item.label}</p>
                </div>
                <Progress value={percentage} className="h-1" />
              </div>
            );
          })}
        </div>

        {/* Summary */}
        <div className="border-t pt-4 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-sm text-muted-foreground">Total Invoices</span>
            <Badge variant="outline" className="text-base">
              {stats.total}
            </Badge>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-sm text-muted-foreground">Collection Rate</span>
            <span className="font-medium">
              {stats.total > 0 
                ? ((stats.paid / (stats.paid + stats.overdue + stats.pending)) * 100).toFixed(1)
                : 0}%
            </span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
