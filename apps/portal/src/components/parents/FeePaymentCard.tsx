import { useState } from "react";
import Box from "@mui/material/Box";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import CreditCardIcon from "@mui/icons-material/CreditCard";
import DownloadIcon from "@mui/icons-material/Download";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { MpesaPaymentDialog } from "@/components/fees/MpesaPaymentDialog";
import { formatCurrency } from "@/lib/utils";
import { downloadFile } from "@/lib/utils/download";
import { compareExactMoney, sumExactMoney } from "@/lib/exact-money";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { fetchStudentInvoices, fetchStudentInvoicePdf, type StudentInvoice } from "@/lib/api/parent";
import { formatDbDate } from "@/lib/db-calendar-date";

interface FeePaymentCardProps {
  studentId: string;
}

export function FeePaymentCard({ studentId }: FeePaymentCardProps) {
  const [showPaymentDialog, setShowPaymentDialog] = useState(false);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  const handleDownload = async (invoice: StudentInvoice) => {
    setDownloadingId(invoice.id);
    try {
      const url = await fetchStudentInvoicePdf(studentId, invoice.id);
      if (!url) {
        toast.error("Invoice PDF is not available yet.");
        return;
      }
      downloadFile(url, `invoice-${invoice.invoice_number}.pdf`);
    } catch {
      toast.error("Failed to download invoice. Please try again.");
    } finally {
      setDownloadingId(null);
    }
  };

  const { data: invoices = [], isLoading } = useQuery({
    queryKey: ["student-invoices", studentId],
    queryFn: async () => {
      return fetchStudentInvoices(studentId);
    },
    enabled: !!studentId,
  });

  const totalBalance = sumExactMoney(invoices.map((inv) => inv.balance), "invoice balance");
  const earliestUnpaidInvoice = invoices.find(inv => inv.status !== "paid");

  if (isLoading) {
    return (
      <Card>
        <CardContent sx={{ p: 4, textAlign: 'center', color: 'text.secondary' }}>
          Loading fee details...
        </CardContent>
      </Card>
    );
  }

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <AttachMoneyIcon sx={{ height: 20, width: 20 }} />
            Fee Payments
          </CardTitle>
        </CardHeader>
        <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 2, bgcolor: 'action.hover', borderRadius: 2 }}>
            <Box>
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Total Outstanding</Box>
              <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{formatCurrency(totalBalance)}</Box>
            </Box>
            <Button
              onClick={() => setShowPaymentDialog(true)}
              disabled={compareExactMoney(totalBalance, "0.00") !== 1}
            >
              <CreditCardIcon sx={{ mr: 1, height: 16, width: 16 }} />
              Make Payment
            </Button>
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
            {invoices.length === 0 ? (
              <Box sx={{ textAlign: 'center', py: 2, color: 'text.secondary', fontSize: '0.875rem' }}>
                No invoices found
              </Box>
            ) : (
              invoices.map((invoice) => (
                <Box key={invoice.id} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 1.5, border: 1, borderColor: 'divider', borderRadius: 2 }}>
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <Box component="p" sx={{ fontWeight: 500 }}>{invoice.invoice_number}</Box>
                      <Badge variant={invoice.status === "paid" ? "default" : "secondary"}>
                        {invoice.status}
                      </Badge>
                    </Box>
                    <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Due: {formatDbDate(invoice.due_date, "PP")}</Box>
                    <Box component="p" sx={{ fontSize: '0.875rem' }}>
                      Balance: <Box component="span" sx={{ fontWeight: 700 }}>{formatCurrency(invoice.balance)}</Box>
                    </Box>
                  </Box>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => { void handleDownload(invoice); /* handleDownload catches its own errors */ }}
                    disabled={downloadingId === invoice.id}
                  >
                    <DownloadIcon sx={{ mr: 1, height: 16, width: 16 }} />
                    {downloadingId === invoice.id ? "Downloading…" : "Download"}
                  </Button>
                </Box>
              ))
            )}
          </Box>
        </CardContent>
      </Card>

      {earliestUnpaidInvoice && (
        <MpesaPaymentDialog
          open={showPaymentDialog}
          onOpenChange={setShowPaymentDialog}
          invoice={earliestUnpaidInvoice}
          balance={earliestUnpaidInvoice.balance}
        />
      )}
    </>
  );
}
