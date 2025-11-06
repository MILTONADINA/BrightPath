import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Plus, FileText, Upload } from "lucide-react";

const FinanceInvoices = () => {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Invoices</h1>
          <p className="text-muted-foreground">
            Create and manage student invoices
          </p>
        </div>
        <Button>
          <Plus className="mr-2 h-4 w-4" />
          New Invoice
        </Button>
      </div>

      <section aria-labelledby="invoice-options-heading">
        <h2 id="invoice-options-heading" className="sr-only">Invoice Creation Options</h2>
        <div className="grid gap-4 md:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FileText className="h-5 w-5" />
                Single Invoice
              </CardTitle>
            <CardDescription>Create invoice for one student</CardDescription>
          </CardHeader>
          <CardContent>
            <Button variant="outline" className="w-full">Create Invoice</Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Upload className="h-5 w-5" />
              Bulk Billing
            </CardTitle>
            <CardDescription>Bill by class, program, or term</CardDescription>
          </CardHeader>
          <CardContent>
            <Button variant="outline" className="w-full">Bulk Billing</Button>
          </CardContent>
          </Card>
        </div>
      </section>
    </div>
  );
};

export default FinanceInvoices;
