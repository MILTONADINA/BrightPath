import Box from "@mui/material/Box";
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
        <CardTitle sx={{ fontSize: { md: '1.125rem' } }}>Invoice Summary</CardTitle>
      </CardHeader>
      <CardContent>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: { xs: 2, sm: 1.5 } }}>
          {summary.map((item) => (
            <Box key={item.status} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: { xs: 2.5, sm: 2, md: 1.5 }, border: 1, borderColor: 'divider', borderRadius: 2 }}>
              <Box>
                <Badge variant={item.color} sx={{ fontSize: { sm: '0.75rem' } }}>{item.status}</Badge>
                <Box component="p" sx={{ fontSize: { xs: '1rem', sm: '0.875rem' }, color: 'text.secondary', mt: { xs: 1, sm: 0.75, md: 0.5 } }}>{item.count} invoices</Box>
              </Box>
              <Box component="p" sx={{ fontSize: { xs: '1.5rem', sm: '1.25rem', md: '1.125rem' }, fontWeight: 700 }}>{formatCurrency(item.amount)}</Box>
            </Box>
          ))}
        </Box>
      </CardContent>
    </Card>
  );
}
