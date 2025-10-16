import { useState } from "react";
import { DashboardLayout } from "@/components/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Plus, Search, DollarSign } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { InvoicesTable } from "@/components/finance/InvoicesTable";
import { PaymentsTable } from "@/components/finance/PaymentsTable";
import { FeeStructuresTable } from "@/components/finance/FeeStructuresTable";
import { CreateInvoiceDialog } from "@/components/finance/CreateInvoiceDialog";
import { CreateFeeStructureDialog } from "@/components/finance/CreateFeeStructureDialog";
import { FinanceSummaryCards } from "@/components/finance/FinanceSummaryCards";
import { useAuth } from "@/contexts/AuthContext";

const FeesManagement = () => {
  const { hasRole } = useAuth();
  const [searchQuery, setSearchQuery] = useState("");
  const [isInvoiceDialogOpen, setIsInvoiceDialogOpen] = useState(false);
  const [isFeeStructureDialogOpen, setIsFeeStructureDialogOpen] = useState(false);
  const [activeTab, setActiveTab] = useState("invoices");

  const canManageFees = hasRole("admin") || hasRole("principal") || hasRole("finance");

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold">Fees & Finance</h1>
            <p className="text-muted-foreground">
              Manage invoices, payments, and fee structures
            </p>
          </div>
          {canManageFees && (
            <div className="flex gap-2">
              <Button
                variant="outline"
                onClick={() => setIsFeeStructureDialogOpen(true)}
              >
                <DollarSign className="mr-2 h-4 w-4" />
                Fee Structure
              </Button>
              <Button onClick={() => setIsInvoiceDialogOpen(true)}>
                <Plus className="mr-2 h-4 w-4" />
                Create Invoice
              </Button>
            </div>
          )}
        </div>

        <FinanceSummaryCards />

        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <div className="flex items-center justify-between">
            <TabsList>
              <TabsTrigger value="invoices">Invoices</TabsTrigger>
              <TabsTrigger value="payments">Payments</TabsTrigger>
              <TabsTrigger value="structures">Fee Structures</TabsTrigger>
            </TabsList>

            <div className="relative w-64">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9"
              />
            </div>
          </div>

          <TabsContent value="invoices" className="mt-6">
            <InvoicesTable searchQuery={searchQuery} />
          </TabsContent>

          <TabsContent value="payments" className="mt-6">
            <PaymentsTable searchQuery={searchQuery} />
          </TabsContent>

          <TabsContent value="structures" className="mt-6">
            <FeeStructuresTable searchQuery={searchQuery} />
          </TabsContent>
        </Tabs>

        <CreateInvoiceDialog
          open={isInvoiceDialogOpen}
          onOpenChange={setIsInvoiceDialogOpen}
        />

        <CreateFeeStructureDialog
          open={isFeeStructureDialogOpen}
          onOpenChange={setIsFeeStructureDialogOpen}
        />
      </div>
    </DashboardLayout>
  );
};

export default FeesManagement;
