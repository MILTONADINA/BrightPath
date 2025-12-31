import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import BusinessIcon from "@mui/icons-material/Business";
import MailIcon from "@mui/icons-material/Mail";
import PhoneIcon from "@mui/icons-material/Phone";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { format } from "date-fns";
import { BillingInvoice, Organization } from "@/types/common";

interface InvoicePreviewDialogProps {
  invoice: BillingInvoice;
  organization: Organization;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm?: () => void;
}

export function InvoicePreviewDialog({
  invoice,
  organization,
  open,
  onOpenChange,
  onConfirm,
}: InvoicePreviewDialogProps) {
  if (!invoice) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Invoice Preview</DialogTitle>
        </DialogHeader>

        {/* Invoice Document */}
        <div className="bg-card text-card-foreground p-8 border rounded-lg">
          {/* Header */}
          <div className="flex justify-between items-start mb-8">
            <div>
              <h1 className="text-3xl font-bold text-primary">INVOICE</h1>
              <p className="text-sm text-gray-600 mt-1">
                #{invoice.invoice_number}
              </p>
            </div>
            <div className="text-right">
              <div className="flex items-center gap-2 mb-2">
                <BusinessIcon className="h-5 w-5" />
                <h2 className="text-lg font-semibold">
                  {organization?.name || "Your Organization"}
                </h2>
              </div>
              {organization?.billing_contact_email && (
                <div className="flex items-center gap-2 text-sm text-gray-600">
                  <MailIcon className="h-4 w-4" />
                  {organization.billing_contact_email}
                </div>
              )}
              {organization?.billing_contact_phone && (
                <div className="flex items-center gap-2 text-sm text-gray-600">
                  <PhoneIcon className="h-4 w-4" />
                  {organization.billing_contact_phone}
                </div>
              )}
            </div>
          </div>

          <Separator className="my-6" />

          {/* Invoice Details */}
          <div className="grid grid-cols-2 gap-8 mb-8">
            <div>
              <h3 className="font-semibold mb-2">Bill To:</h3>
              <p className="text-sm">
                {invoice.tenant_name || "Client Name"}
              </p>
            </div>
            <div>
              <div className="space-y-1 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-600">Invoice Date:</span>
                  <span className="font-medium">
                    {format(new Date(invoice.created_at || new Date()), "MMM d, yyyy")}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Due Date:</span>
                  <span className="font-medium">
                    {format(new Date(invoice.due_date || new Date()), "MMM d, yyyy")}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Billing Period:</span>
                  <span className="font-medium">
                    {format(new Date(invoice.billing_period_start || new Date()), "MMM d")} -{" "}
                    {format(new Date(invoice.billing_period_end || new Date()), "MMM d, yyyy")}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Line Items */}
          <div className="mb-8">
            <table className="w-full" role="table" aria-label="Invoice line items">
              <caption className="sr-only">
                Invoice line items showing descriptions and amounts for {invoice.invoice_number}
              </caption>
              <thead className="border-b-2">
                <tr>
                  <th className="text-left py-2" scope="col" id="description-header">Description</th>
                  <th className="text-right py-2" scope="col" id="amount-header">Amount</th>
                </tr>
              </thead>
              <tbody>
                <tr className="border-b">
                  <th className="py-3 text-left font-normal" scope="row" headers="description-header" aria-label="Subscription plan item">
                    <div>
                      <p className="font-medium">
                        {invoice.plan_name || "Subscription Plan"}
                      </p>
                      <p className="text-sm text-gray-600">Monthly subscription</p>
                    </div>
                  </th>
                  <td className="text-right py-3" headers="amount-header">
                    {new Intl.NumberFormat("en-KE", {
                      style: "currency",
                      currency: "KES",
                    }).format((invoice.base_amount || invoice.total_amount) || 0)}
                  </td>
                </tr>

                {(invoice.usage_charges || 0) > 0 && (
                  <tr className="border-b">
                    <th className="py-3 text-left font-normal" scope="row" headers="description-header" aria-label="Usage charges item">
                      <div>
                        <p className="font-medium">Usage Charges</p>
                        <p className="text-sm text-gray-600">
                          Overage fees for additional resources
                        </p>
                      </div>
                    </th>
                    <td className="text-right py-3" headers="amount-header">
                    {new Intl.NumberFormat("en-KE", {
                      style: "currency",
                      currency: "KES",
                    }).format(invoice.usage_charges || 0)}
                  </td>
                  </tr>
                )}

                {(invoice.addon_charges || 0) > 0 && (
                  <tr className="border-b">
                    <th className="py-3 text-left font-normal" scope="row" headers="description-header" aria-label="Add-on services item">
                      <div>
                        <p className="font-medium">Add-on Services</p>
                        <p className="text-sm text-gray-600">
                          Additional features and services
                        </p>
                      </div>
                    </th>
                    <td className="text-right py-3" headers="amount-header">
                    {new Intl.NumberFormat("en-KE", {
                      style: "currency",
                      currency: "KES",
                    }).format(invoice.addon_charges || 0)}
                  </td>
                  </tr>
                )}

                {(invoice.discount_amount || 0) > 0 && (
                  <tr className="border-b text-green-600">
                    <th className="py-3 text-left font-normal" scope="row" headers="description-header" aria-label="Discount item">
                      <div>
                        <p className="font-medium">Discount</p>
                        <p className="text-sm">Promotional discount applied</p>
                      </div>
                    </th>
                    <td className="text-right py-3" headers="amount-header">
                      -
                      {new Intl.NumberFormat("en-KE", {
                        style: "currency",
                        currency: "KES",
                      }).format(invoice.discount_amount || 0)}
                    </td>
                  </tr>
                )}

                {(invoice.tax_amount || 0) > 0 && (
                  <tr className="border-b">
                    <td className="py-3">
                      <p className="font-medium">VAT (16%)</p>
                    </td>
                    <td className="text-right py-3">
                      {new Intl.NumberFormat("en-KE", {
                        style: "currency",
                        currency: "KES",
                      }).format(invoice.tax_amount || 0)}
                    </td>
                  </tr>
                )}
              </tbody>
              <tfoot className="border-t-2">
                <tr>
                  <td className="py-4 text-right font-semibold text-lg">
                    Total Amount Due:
                  </td>
                  <td className="py-4 text-right font-bold text-2xl text-primary">
                    {new Intl.NumberFormat("en-KE", {
                      style: "currency",
                      currency: "KES",
                    }).format(invoice.total_amount)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>

          {/* Payment Instructions */}
          <div className="bg-gray-50 p-4 rounded-lg">
            <h4 className="font-semibold mb-2">Payment Instructions</h4>
            <p className="text-sm text-gray-600">
              Please make payment within the due date to avoid service interruption.
              Payment can be made via M-Pesa, bank transfer, or credit card.
            </p>
          </div>

          {/* Footer */}
          <div className="mt-8 pt-4 border-t text-center text-sm text-gray-600">
            <p>Thank you for your business!</p>
            <p className="mt-1">
              For questions about this invoice, please contact our billing team.
            </p>
          </div>
        </div>

        {/* Actions */}
        <div className="flex gap-2 justify-end">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Close Preview
          </Button>
          {onConfirm && (
            <Button onClick={onConfirm}>
              Confirm & Generate Invoice
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
