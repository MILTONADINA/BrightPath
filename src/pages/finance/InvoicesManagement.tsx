import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Search, Receipt, DollarSign, AlertCircle, CheckCircle } from "lucide-react";
import InvoicesTable from "@/components/finance/InvoicesTable";
import PaymentsTable from "@/components/finance/PaymentsTable";
import CreateInvoiceDialog from "@/components/finance/CreateInvoiceDialog";
import FinanceStats from "@/components/finance/FinanceStats";

export default function InvoicesManagement() {
  const [searchQuery, setSearchQuery] = useState("");

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Fee Management & Invoicing</h1>
          <p className="text-muted-foreground">
            Manage student fees, invoices, and payment records
          </p>
        </div>
        <CreateInvoiceDialog />
      </div>

      <FinanceStats />

      <Tabs defaultValue="invoices" className="space-y-4">
        <TabsList>
          <TabsTrigger value="invoices" className="gap-2">
            <Receipt className="h-4 w-4" />
            Invoices
          </TabsTrigger>
          <TabsTrigger value="payments" className="gap-2">
            <DollarSign className="h-4 w-4" />
            Payments
          </TabsTrigger>
        </TabsList>

        <Card>
          <CardHeader>
            <CardTitle>Search</CardTitle>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search by student name, invoice number..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10"
              />
            </div>
          </CardHeader>
          <CardContent>
            <TabsContent value="invoices" className="mt-0">
              <InvoicesTable searchQuery={searchQuery} />
            </TabsContent>
            <TabsContent value="payments" className="mt-0">
              <PaymentsTable searchQuery={searchQuery} />
            </TabsContent>
          </CardContent>
        </Card>
      </Tabs>
    </div>
  );
}
