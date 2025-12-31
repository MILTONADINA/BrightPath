import { useState } from "react";
import AddIcon from "@mui/icons-material/Add";
import DescriptionIcon from "@mui/icons-material/Description";
import SearchIcon from "@mui/icons-material/Search";
import UploadIcon from "@mui/icons-material/Upload";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { CreateInvoiceDialog } from "@/components/fees/InvoiceDialog";
import { BulkInvoiceDialog } from "@/components/fees/BulkInvoiceDialog";
import { useStudents } from "@/hooks/useStudents";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import InvoicesTable from "@/components/finance/InvoicesTable";
import { Input } from "@/components/ui/input";

const FinanceInvoices = () => {
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [bulkDialogOpen, setBulkDialogOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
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
          <AddIcon className="mr-2 h-4 w-4" />
          New Invoice
        </Button>
      </div>

      <Tabs defaultValue="list" className="space-y-4">
        <TabsList>
          <TabsTrigger value="list">All Invoices</TabsTrigger>
          <TabsTrigger value="actions">Creation Tools</TabsTrigger>
        </TabsList>

        <TabsContent value="list" className="space-y-4">
          <Card>
            <CardHeader>
              <div className="flex justify-between items-center">
                <div>
                  <CardTitle>Invoice List</CardTitle>
                  <CardDescription>
                    View and manage all student invoices
                  </CardDescription>
                </div>
                <div className="relative w-64">
                  <SearchIcon className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Search invoices..."
                    className="pl-8"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <InvoicesTable searchQuery={searchQuery} />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="actions" className="space-y-4">
          <section aria-labelledby="invoice-options-heading">
            <h2 id="invoice-options-heading" className="sr-only">Invoice Creation Options</h2>
            <div className="grid gap-4 md:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <DescriptionIcon className="h-5 w-5" />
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
                    <UploadIcon className="h-5 w-5" />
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
        </TabsContent>
      </Tabs>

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
