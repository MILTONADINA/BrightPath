/**
 * PDF Generator
 * Generate and download invoices and receipts as PDFs
 */

import { useState } from "react";
import PictureAsPdfIcon from "@mui/icons-material/PictureAsPdf";
import ReceiptIcon from "@mui/icons-material/Receipt";
import DescriptionIcon from "@mui/icons-material/Description";
import DownloadIcon from "@mui/icons-material/Download";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useGenerateReceiptPDF, useGenerateInvoicePDF } from "@/hooks/usePdf";

import { ErrorState } from "@/components/shared/ErrorState";
import { useTranslation } from "react-i18next";
import Box from "@mui/material/Box";
export default function PDFGenerator() {
  const { t } = useTranslation('pages');
  const [paymentId, setPaymentId] = useState("");
  const [invoiceId, setInvoiceId] = useState("");
  const [email, setEmail] = useState("");

  const generateReceipt = useGenerateReceiptPDF();
  const generateInvoice = useGenerateInvoicePDF();

  const handleGenerateReceipt = () => {
    if (paymentId) {
      generateReceipt.mutate({ paymentId, email: email || undefined });
    }
  };

  const handleGenerateInvoice = () => {
    if (invoiceId) {
      generateInvoice.mutate(invoiceId);
    }
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="PDF Generator" description="Generate and download invoices and receipts" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Receipts</CardTitle>
            <ReceiptIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '0.875rem' }}>Generate payment receipts</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Invoices</CardTitle>
            <DescriptionIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '0.875rem' }}>Generate invoices</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Format</CardTitle>
            <PictureAsPdfIcon sx={{ height: 16, width: 16, color: 'error.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '0.875rem', fontWeight: 700, color: 'red.600' }}>PDF</Box></CardContent>
        </Card>
      </Box>

      <Tabs defaultValue="receipt" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <TabsList><TabsTrigger value="receipt">Receipt</TabsTrigger><TabsTrigger value="invoice">Invoice</TabsTrigger></TabsList>

        <TabsContent value="receipt">
          <Card>
            <CardHeader><CardTitle>Generate Receipt</CardTitle><CardDescription>Generate a PDF receipt for a payment</CardDescription></CardHeader>
            <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Box sx={{ gridTemplateColumns: { md: 'repeat(2, 1fr)' } ,  display: 'grid', gap: 2 }}>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label>Payment ID</Label>
                  <Input value={paymentId} onChange={(e) => setPaymentId(e.target.value)} placeholder="Enter payment ID..." />
                </Box>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label>Email (Optional)</Label>
                  <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Send copy to email..." />
                </Box>
              </Box>
              <Button onClick={handleGenerateReceipt} disabled={!paymentId || generateReceipt.isPending}>
                {generateReceipt.isPending ? <CircularProgress size={16} sx={{ mr: 1 }} /> : <DownloadIcon sx={{ mr: 1, height: 16, width: 16 }} />}
                Generate Receipt PDF
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="invoice">
          <Card>
            <CardHeader><CardTitle>Generate Invoice</CardTitle><CardDescription>Generate a PDF invoice</CardDescription></CardHeader>
            <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label>Invoice ID</Label>
                <Input value={invoiceId} onChange={(e) => setInvoiceId(e.target.value)} placeholder="Enter invoice ID..." />
              </Box>
              <Button onClick={handleGenerateInvoice} disabled={!invoiceId || generateInvoice.isPending}>
                {generateInvoice.isPending ? <CircularProgress size={16} sx={{ mr: 1 }} /> : <DownloadIcon sx={{ mr: 1, height: 16, width: 16 }} />}
                Generate Invoice PDF
              </Button>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </Box>
  );
}
