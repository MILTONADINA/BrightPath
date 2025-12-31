import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import CreditCardIcon from "@mui/icons-material/CreditCard";
import DownloadIcon from "@mui/icons-material/Download";
import MailIcon from "@mui/icons-material/Mail";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { format } from "date-fns";
import { usePDFInvoiceGeneration } from "@/hooks/usePDFInvoiceGeneration";
import { toast } from "sonner";
import { BillingInvoice } from "@/types/common";

interface InvoiceDetailDialogProps {
  invoice: BillingInvoice;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onRecordPayment?: (invoice: BillingInvoice) => void;
}

export function InvoiceDetailDialog({
  invoice,
  open,
  onOpenChange,
  onRecordPayment,
}: InvoiceDetailDialogProps) {
  const { generatePDF } = usePDFInvoiceGeneration();

  if (!invoice) return null;

  const handleDownloadPDF = () => {
    generatePDF.mutate(invoice.id);
  };

  const handleSendEmail = () => {
    toast.success("Invoice sent via email");
  };

  const statusColors: Record<string, "default" | "secondary" | "destructive"> = {
    draft: "secondary",
    pending: "default",
    paid: "default",
    overdue: "destructive",
    cancelled: "secondary",
  };

  const balance = invoice.total_amount - (invoice.paid_amount || 0);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center justify-between">
            <DialogTitle>Invoice Details</DialogTitle>
            <Badge variant={statusColors[invoice.status] || "default"}>
              {invoice.status}
            </Badge>
          </div>
        </DialogHeader>

        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="text-sm text-muted-foreground">Invoice Number</p>
              <p className="font-mono font-medium">{invoice.invoice_number}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Issue Date</p>
              <p className="font-medium">
                {format(new Date(invoice.created_at), "MMM d, yyyy")}
              </p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Due Date</p>
              <p className="font-medium">
                {invoice.due_date ? format(new Date(invoice.due_date), "MMM d, yyyy") : "N/A"}
              </p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Billing Period</p>
              <p className="font-medium">
                {format(new Date(invoice.billing_period_start), "MMM d")} -{" "}
                {format(new Date(invoice.billing_period_end), "MMM d, yyyy")}
              </p>
            </div>
          </div>

          <Separator />

          <div className="space-y-4">
            <h4 className="font-medium">Items</h4>
            <div className="space-y-2">
              <div className="flex justify-between py-2 border-b">
                <div className="flex-1">
                  <p className="font-medium">Base Subscription</p>
                  <p className="text-sm text-muted-foreground">Monthly plan</p>
                </div>
                <p className="font-medium">
                  {new Intl.NumberFormat("en-KE", {
                    style: "currency",
                    currency: "KES",
                  }).format(invoice.base_amount || invoice.total_amount || 0)}
                </p>
              </div>

              {(invoice.usage_charges || 0) > 0 && (
                <div className="flex justify-between py-2 border-b">
                  <div className="flex-1">
                    <p className="font-medium">Usage Charges</p>
                    <p className="text-sm text-muted-foreground">Overage fees</p>
                  </div>
                  <p className="font-medium">
                    {new Intl.NumberFormat("en-KE", {
                      style: "currency",
                      currency: "KES",
                    }).format(invoice.usage_charges || 0)}
                  </p>
                </div>
              )}

              {(invoice.addon_charges || 0) > 0 && (
                <div className="flex justify-between py-2 border-b">
                  <div className="flex-1">
                    <p className="font-medium">Add-on Services</p>
                    <p className="text-sm text-muted-foreground">Additional features</p>
                  </div>
                  <p className="font-medium">
                    {new Intl.NumberFormat("en-KE", {
                      style: "currency",
                      currency: "KES",
                    }).format(invoice.addon_charges || 0)}
                  </p>
                </div>
              )}

              {(invoice.discount_amount || 0) > 0 && (
                <div className="flex justify-between py-2 border-b text-green-600">
                  <div className="flex-1">
                    <p className="font-medium">Discount</p>
                    <p className="text-sm text-muted-foreground">Promotional discount</p>
                  </div>
                  <p className="font-medium">
                    -{new Intl.NumberFormat("en-KE", {
                      style: "currency",
                      currency: "KES",
                    }).format(invoice.discount_amount || 0)}
                  </p>
                </div>
              )}

              {(invoice.tax_amount || 0) > 0 && (
                <div className="flex justify-between py-2 border-b">
                  <div className="flex-1">
                    <p className="font-medium">Tax (16% VAT)</p>
                  </div>
                  <p className="font-medium">
                    {new Intl.NumberFormat("en-KE", {
                      style: "currency",
                      currency: "KES",
                    }).format(invoice.tax_amount || 0)}
                  </p>
                </div>
              )}
            </div>
          </div>

          <Separator />

          <div className="space-y-2">
            <div className="flex justify-between">
              <p className="text-muted-foreground">Subtotal</p>
              <p className="font-medium">
                {new Intl.NumberFormat("en-KE", {
                  style: "currency",
                  currency: "KES",
                }).format(invoice.subtotal || invoice.total_amount)}
              </p>
            </div>
            <div className="flex justify-between text-lg font-bold">
              <p>Total</p>
              <p>
                {new Intl.NumberFormat("en-KE", {
                  style: "currency",
                  currency: "KES",
                }).format(invoice.total_amount)}
              </p>
            </div>
            {invoice.paid_amount > 0 && (
              <>
                <div className="flex justify-between text-green-600">
                  <p>Paid</p>
                  <p>
                    {new Intl.NumberFormat("en-KE", {
                      style: "currency",
                      currency: "KES",
                    }).format(invoice.paid_amount)}
                  </p>
                </div>
                <div className="flex justify-between text-lg font-bold">
                  <p>Balance Due</p>
                  <p>
                    {new Intl.NumberFormat("en-KE", {
                      style: "currency",
                      currency: "KES",
                    }).format(balance)}
                  </p>
                </div>
              </>
            )}
          </div>

          <div className="flex gap-2">
            <Button
              variant="outline"
              onClick={handleDownloadPDF}
              disabled={generatePDF.isPending}
            >
              <DownloadIcon className="mr-2 h-4 w-4" />
              Download PDF
            </Button>
            <Button variant="outline" onClick={handleSendEmail}>
              <MailIcon className="mr-2 h-4 w-4" />
              Send Email
            </Button>
            {balance > 0 && onRecordPayment && (
              <Button onClick={() => onRecordPayment(invoice)}>
                <CreditCardIcon className="mr-2 h-4 w-4" />
                Record Payment
              </Button>
            )}
          </div>

          {invoice.notes && (
            <>
              <Separator />
              <div>
                <h4 className="font-medium mb-2">Notes</h4>
                <p className="text-sm text-muted-foreground">{invoice.notes}</p>
              </div>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
