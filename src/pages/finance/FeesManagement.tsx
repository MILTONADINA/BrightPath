import { useState } from "react";
import AddIcon from "@mui/icons-material/Add";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import SearchIcon from "@mui/icons-material/Search";
import { DashboardLayout } from "@/components/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import InvoicesTable from "@/components/finance/InvoicesTable";
import PaymentsTable from "@/components/finance/PaymentsTable";
import { FeeStructuresTable } from "@/components/finance/FeeStructuresTable";
import CreateInvoiceDialog from "@/components/finance/CreateInvoiceDialog";
import { CreateFeeStructureDialog } from "@/components/finance/CreateFeeStructureDialog";
import { FinanceSummaryCards } from "@/components/finance/FinanceSummaryCards";
import { useAuth } from "@/contexts/AuthContext";
import Box from "@mui/material/Box";

const FeesManagement = () => {
  const { hasRole } = useAuth();
  const [searchQuery, setSearchQuery] = useState("");
  const [isFeeStructureDialogOpen, setIsFeeStructureDialogOpen] = useState(false);
  const [activeTab, setActiveTab] = useState("invoices");

  const canManageFees = hasRole("admin") || hasRole("principal") || hasRole("finance");

  return (
    <DashboardLayout>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Fees & Finance</Box>
            <Box component="p" sx={{ color: 'text.secondary' }}>
              Manage invoices, payments, and fee structures
            </Box>
          </div>
          {canManageFees && (
            <Box sx={{ display: 'flex', gap: 1 }}>
              <Button
                variant="outline"
                onClick={() => setIsFeeStructureDialogOpen(true)}
              >
                <AttachMoneyIcon sx={{ mr: 1, height: 16, width: 16 }} />
                Fee Structure
              </Button>
              <CreateInvoiceDialog />
            </Box>
          )}
        </Box>

        <FinanceSummaryCards />

        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <TabsList>
              <TabsTrigger value="invoices">Invoices</TabsTrigger>
              <TabsTrigger value="payments">Payments</TabsTrigger>
              <TabsTrigger value="structures">Fee Structures</TabsTrigger>
            </TabsList>

            <Box sx={{ position: 'relative', width: '256px' }}>
              <SearchIcon className="top-1/2 -translate-y-1/2" sx={{ position: 'absolute', left: 12, height: 16, width: 16, color: 'text.secondary' }} />
              <Input
                placeholder="Search..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                sx={{ pl: 4.5 }}
              />
            </Box>
          </Box>

          <TabsContent value="invoices" sx={{ mt: 3 }}>
            <InvoicesTable searchQuery={searchQuery} />
          </TabsContent>

          <TabsContent value="payments" sx={{ mt: 3 }}>
            <PaymentsTable searchQuery={searchQuery} />
          </TabsContent>

          <TabsContent value="structures" sx={{ mt: 3 }}>
            <FeeStructuresTable searchQuery={searchQuery} />
          </TabsContent>
        </Tabs>

        <CreateFeeStructureDialog
          open={isFeeStructureDialogOpen}
          onOpenChange={setIsFeeStructureDialogOpen}
        />
      </Box>
    </DashboardLayout>
  );
};

export default FeesManagement;
