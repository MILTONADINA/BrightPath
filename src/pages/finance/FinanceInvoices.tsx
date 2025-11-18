import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Plus, FileText, Upload } from "lucide-react";
import { CreateInvoiceDialog } from "@/components/fees/InvoiceDialog";
import { BulkInvoiceDialog } from "@/components/fees/BulkInvoiceDialog";
import { useStudents } from "@/hooks/useStudents";

const FinanceInvoices = () => {
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [bulkDialogOpen, setBulkDialogOpen] = useState(false);
  const { data: students } = useStudents();

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Invoices</h1>
          <p className="text-muted-foreground">
            Create and manage student invoices
          </p>
        </div>
        <Button onClick={() => setCreateDialogOpen(true)}>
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
            <Button variant="outline" className="w-full" onClick={() => setCreateDialogOpen(true)}>
              Create Invoice
            </Button>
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
            <Button
              variant="outline"
              className="w-full"
              onClick={() => setBulkDialogOpen(true)}
              disabled={!students || students.length === 0}
            >
              Bulk Billing
            </Button>
          </CardContent>
          </Card>
        </div>
      </section>

      {/* Create Invoice Dialog */}
      <CreateInvoiceDialog
        open={createDialogOpen}
        onOpenChange={setCreateDialogOpen}
      />

      {/* Bulk Invoice Dialog */}
      {students && (
        <BulkInvoiceDialog
          open={bulkDialogOpen}
          onOpenChange={setBulkDialogOpen}
          students={students}
        />
      )}
    </div>
  );
};

export default FinanceInvoices;
