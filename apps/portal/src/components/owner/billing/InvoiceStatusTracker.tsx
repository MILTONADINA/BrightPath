import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import CancelIcon from "@mui/icons-material/Cancel";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import DescriptionIcon from "@mui/icons-material/Description";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { BillingInvoice } from "@/types/common";
import { Box } from "@mui/material";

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

  const billed = stats.paid + stats.overdue + stats.pending;
  const collectionRate = billed > 0 ? ((stats.paid / billed) * 100).toFixed(1) : "0";

  const statusItems = [
    { status: "draft", label: "Draft", count: stats.draft, icon: DescriptionIcon, color: "text.secondary", bgColor: "grey.100" },
    { status: "pending", label: "Pending", count: stats.pending, icon: AccessTimeIcon, color: "warning.main", bgColor: "warning.light" },
    { status: "paid", label: "Paid", count: stats.paid, icon: CheckCircleIcon, color: "success.main", bgColor: "success.light" },
    { status: "overdue", label: "Overdue", count: stats.overdue, icon: CancelIcon, color: "error.main", bgColor: "error.light" },
  ];

  return (
    <Card>
      <CardHeader>
        <CardTitle>Invoice Status</CardTitle>
        <CardDescription>Current invoice distribution</CardDescription>
      </CardHeader>
      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 2 }}>
          {statusItems.map((item) => {
            const Icon = item.icon;
            const percentage = stats.total > 0 ? (item.count / stats.total) * 100 : 0;

            return (
              <Box key={item.status} sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Box sx={{ p: 1.5, borderRadius: 2, bgcolor: item.bgColor }}>
                  <Icon sx={{ height: 20, width: 20, color: item.color }} />
                </Box>
                <Box>
                  <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{item.count}</Box>
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{item.label}</Box>
                </Box>
                <Progress value={percentage} sx={{ height: 4 }} />
              </Box>
            );
          })}
        </Box>

        {/* Summary */}
        <Box sx={{ borderTop: 1, borderColor: 'divider', pt: 2, display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <Box component="span" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Total Invoices</Box>
            <Badge variant="outline" sx={{ fontSize: '1rem' }}>
              {stats.total}
            </Badge>
          </Box>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <Box component="span" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Collection Rate</Box>
            <Box component="span" sx={{ fontWeight: 500 }}>
              {collectionRate}%
            </Box>
          </Box>
        </Box>
      </CardContent>
    </Card>
  );
}
