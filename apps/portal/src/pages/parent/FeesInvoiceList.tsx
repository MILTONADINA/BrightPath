import CreditCardIcon from "@mui/icons-material/CreditCard";
import DownloadIcon from "@mui/icons-material/Download";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { formatCurrency } from "@/lib/utils";
import Box from "@mui/material/Box";
import { formatDbDate } from "@/lib/db-calendar-date";
import { compareExactMoney } from '@/lib/exact-money';

interface InvoiceWithDetails {
  id: string;
  invoice_number: string;
  total_amount: string;
  paid_amount: string;
  balance: string;
  status: string;
  due_date: string;
  student_id: string;
  students?: {
    profiles?: {
      full_name: string;
    };
    admission_number: string;
  };
}

interface FeesInvoiceListProps {
  invoices: InvoiceWithDetails[];
  selectedChildId: string | undefined;
  childName: string | undefined;
  currency: string;
  onPayNow: (invoice: InvoiceWithDetails) => void;
  onDownloadReceipt: (invoiceId: string) => void;
}

export function FeesInvoiceList({
  invoices,
  selectedChildId,
  childName,
  currency,
  onPayNow,
  onDownloadReceipt,
}: FeesInvoiceListProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Invoices</CardTitle>
        <CardDescription>
          {childName
            ? `Invoices for ${childName}`
            : "Select a child to view invoices"}
        </CardDescription>
      </CardHeader>
      <CardContent>
        {!selectedChildId ? (
          <Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}>
            Please select a child to view invoices
          </Box>
        ) : !invoices || invoices.length === 0 ? (
          <Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}>
            No invoices found for this child
          </Box>
        ) : (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            {invoices.map((invoice) => (
              <Card key={invoice.id} className="border-l-4 border-l-primary">
                <CardContent sx={{ p: 2 }}>
                  <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 2 }}>
                    <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 1 }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <Box component="h3" sx={{ fontWeight: 600, fontSize: '1.125rem' }}>{invoice.invoice_number}</Box>
                        <Badge
                          variant={
                            invoice.status === "paid"
                              ? "default"
                              : invoice.status === "partial"
                                ? "secondary"
                                : invoice.status === "overdue"
                                  ? "destructive"
                                  : "outline"
                          }
                        >
                          {invoice.status}
                        </Badge>
                      </Box>
                      <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                        Due: {formatDbDate(invoice.due_date, "MMM d, yyyy")}
                      </Box>
                      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 2, fontSize: '0.875rem' }}>
                        <div>
                          <Box component="p" sx={{ color: 'text.secondary' }}>Total</Box>
                          <Box component="p" sx={{ fontWeight: 600 }}>{formatCurrency(invoice.total_amount, currency)}</Box>
                        </div>
                        <div>
                          <Box component="p" sx={{ color: 'text.secondary' }}>Paid</Box>
                          <Box component="p" sx={{ fontWeight: 600, color: 'success.main' }}>
                            {formatCurrency(invoice.paid_amount || '0.00', currency)}
                          </Box>
                        </div>
                        <div>
                          <Box component="p" sx={{ color: 'text.secondary' }}>Balance</Box>
                          <Box component="p" sx={{ fontWeight: 600, color: 'warning.main' }}>
                            {formatCurrency(invoice.balance, currency)}
                          </Box>
                        </div>
                      </Box>
                    </Box>
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                      {compareExactMoney(invoice.balance, '0.00') === 1 && (
                        <Button
                          onClick={() => onPayNow(invoice)}
                          sx={{ minHeight: '44px' }}
                          size="lg"
                        >
                          <CreditCardIcon sx={{ mr: 1, height: 16, width: 16 }} />
                          Pay Now
                        </Button>
                      )}
                      <Button
                        variant="outline"
                        onClick={() => onDownloadReceipt(invoice.id)}
                        sx={{ minHeight: '44px' }}
                      >
                        <DownloadIcon sx={{ mr: 1, height: 16, width: 16 }} />
                        Receipt
                      </Button>
                    </Box>
                  </Box>
                </CardContent>
              </Card>
            ))}
          </Box>
        )}
      </CardContent>
    </Card>
  );
}

export type { InvoiceWithDetails };
