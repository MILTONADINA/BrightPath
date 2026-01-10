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
    <div className="space-y-6">
      <PageHeader title="PDF Generator" description="Generate and download invoices and receipts" />

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Receipts</CardTitle>
            <ReceiptIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-sm">Generate payment receipts</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Invoices</CardTitle>
            <DescriptionIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent><div className="text-sm">Generate invoices</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Format</CardTitle>
            <PictureAsPdfIcon className="h-4 w-4 text-red-500" />
          </CardHeader>
          <CardContent><div className="text-sm font-bold text-red-600">PDF</div></CardContent>
        </Card>
      </div>

      <Tabs defaultValue="receipt" className="space-y-4">
        <TabsList><TabsTrigger value="receipt">Receipt</TabsTrigger><TabsTrigger value="invoice">Invoice</TabsTrigger></TabsList>

        <TabsContent value="receipt">
          <Card>
            <CardHeader><CardTitle>Generate Receipt</CardTitle><CardDescription>Generate a PDF receipt for a payment</CardDescription></CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label>Payment ID</Label>
                  <Input value={paymentId} onChange={(e) => setPaymentId(e.target.value)} placeholder="Enter payment ID..." />
                </div>
                <div className="space-y-2">
                  <Label>Email (Optional)</Label>
                  <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Send copy to email..." />
                </div>
              </div>
              <Button onClick={handleGenerateReceipt} disabled={!paymentId || generateReceipt.isPending}>
                {generateReceipt.isPending ? <CircularProgress size={16} className="mr-2" /> : <DownloadIcon className="mr-2 h-4 w-4" />}
                Generate Receipt PDF
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="invoice">
          <Card>
            <CardHeader><CardTitle>Generate Invoice</CardTitle><CardDescription>Generate a PDF invoice</CardDescription></CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label>Invoice ID</Label>
                <Input value={invoiceId} onChange={(e) => setInvoiceId(e.target.value)} placeholder="Enter invoice ID..." />
              </div>
              <Button onClick={handleGenerateInvoice} disabled={!invoiceId || generateInvoice.isPending}>
                {generateInvoice.isPending ? <CircularProgress size={16} className="mr-2" /> : <DownloadIcon className="mr-2 h-4 w-4" />}
                Generate Invoice PDF
              </Button>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
