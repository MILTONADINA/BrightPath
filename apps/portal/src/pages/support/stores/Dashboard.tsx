import { useState } from "react";
import AssignmentIcon from "@mui/icons-material/Assignment";
import InventoryIcon from "@mui/icons-material/Inventory";
import WarningIcon from "@mui/icons-material/Warning";
import PackageMinus from "@mui/icons-material/RemoveShoppingCart";
import PackagePlus from "@mui/icons-material/AddShoppingCart";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import {
  useStoresStats,
  useStoreItems,
  useStoreTransactions,
  useStoreRequisitions,
  useAdjustStock,
  useProcessRequisition,
  useCompleteStoreItemsForReport,
} from "@/hooks/useStores";
import Box from "@mui/material/Box";
import { StoresTabContent } from "./StoresTabContent";
import { StockAdjustmentDialog } from "./StockAdjustmentDialog";
import { ErrorState } from "@/components/shared/ErrorState";
import { StoresReportsPanel } from './StoresReportsPanel';

export default function StoresDashboard() {
  const [activeTab, setActiveTab] = useState("inventory");
  const [searchTerm, setSearchTerm] = useState("");
  const [inventoryPage, setInventoryPage] = useState(1);
  const [isStockDialogOpen, setIsStockDialogOpen] = useState(false);
  const [stockAction, setStockAction] = useState<"in" | "out">("in");
  const [stockEntry, setStockEntry] = useState({
    itemId: "",
    quantity: "",
    reason: "",
    reference: "",
  });

  const { data: stats, isLoading: statsLoading, error: statsError, refetch: refetchStats } = useStoresStats();
  const { data: inventoryPageData, isLoading: inventoryLoading, error: inventoryError, refetch: refetchInventory } = useStoreItems(searchTerm || undefined, 50, inventoryPage);
  const inventory = inventoryPageData?.items;
  const completeInventory = useCompleteStoreItemsForReport(activeTab === 'reports', searchTerm || undefined);
  const { data: transactions, error: transactionsError, refetch: refetchTransactions } = useStoreTransactions(20);
  const { data: requisitions, error: requisitionsError, refetch: refetchRequisitions } = useStoreRequisitions('pending');

  const adjustStockMutation = useAdjustStock();
  const processRequisitionMutation = useProcessRequisition();
  // INV-TRUTH-001: rejected stores reads are not zero stock/requests and do not
  // prove that inventory, transaction, or requisition lists are empty.
  const readError = statsError || inventoryError || transactionsError || requisitionsError;
  if (readError) return <ErrorState error={readError} retry={() => void Promise.all([refetchStats(), refetchInventory(), refetchTransactions(), refetchRequisitions()])} />;


  const handleStockAdjustment = () => {
    const item = inventory?.find((i) => i.id === stockEntry.itemId);
    if (!item) return;
    adjustStockMutation.mutate({
      itemId: stockEntry.itemId,
      quantity: parseInt(stockEntry.quantity),
      action: stockAction,
      reason: stockEntry.reason,
      reference: stockEntry.reference || undefined,
    }, {
      onSuccess: () => {
        setIsStockDialogOpen(false);
        setStockEntry({ itemId: "", quantity: "", reason: "", reference: "" });
      },
    });
  };

  const openStockDialog = (action: "in" | "out") => {
    setStockAction(action);
    setIsStockDialogOpen(true);
  };

  const statCards = [
    { label: "Total Items", value: stats?.totalItems || 0, icon: InventoryIcon, color: "text-blue-600" },
    { label: "Low Stock", value: stats?.lowStock || 0, icon: WarningIcon, color: "text-orange-600" },
    { label: "Out of Stock", value: stats?.outOfStock || 0, icon: PackageMinus, color: "text-red-600" },
    { label: "Pending Requests", value: stats?.pendingRequests || 0, icon: AssignmentIcon, color: "text-purple-600" },
  ];

  return (
    <Box sx={{ maxWidth: 'lg', mx: 'auto', px: 2, p: 3, display: 'flex', flexDirection: 'column', gap: 3 }}>
      {/* Header */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div>
          <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Store Keeper Dashboard</Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>Inventory management, stock control, and requisitions</Box>
        </div>
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button variant="outline" onClick={() => openStockDialog("out")}>
            <PackageMinus sx={{ mr: 1, height: 16, width: 16 }} />Stock Out
          </Button>
          <Button onClick={() => openStockDialog("in")}>
            <PackagePlus sx={{ mr: 1, height: 16, width: 16 }} />Stock In
          </Button>
        </Box>
      </Box>

      {/* Alerts */}
      {(stats?.lowStock || 0) > 0 && (
        <Card sx={{ borderColor: 'warning.light', bgcolor: 'warning.light' }}>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1, color: 'warning.main' }}>
              <WarningIcon sx={{ height: 20, width: 20 }} />
              {stats?.lowStock} Item{(stats?.lowStock || 0) > 1 ? "s" : ""} Running Low
              {stats?.outOfStock && stats.outOfStock > 0 && ` \u2022 ${stats.outOfStock} Out of Stock`}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Button size="sm" variant="outline" sx={{ bgcolor: 'background.paper' }} onClick={() => setActiveTab("inventory")}>View Low Stock Items</Button>
          </CardContent>
        </Card>
      )}

      {/* Stats Grid */}
      <Box sx={{ gridTemplateColumns: { lg: 'repeat(4, 1fr)' }, display: 'grid', gap: 2 }}>
        {statCards.map((stat) => (
          <Card key={stat.label}>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>{stat.label}</CardTitle>
              <stat.icon sx={{ fontSize: 16 }} />
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{statsLoading ? "..." : stat.value}</Box>
            </CardContent>
          </Card>
        ))}
      </Box>

      {/* Main Content */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="inventory">Inventory</TabsTrigger>
          <TabsTrigger value="transactions">Transactions</TabsTrigger>
          <TabsTrigger value="requisitions">Requisitions</TabsTrigger>
          <TabsTrigger value="reports">Reports</TabsTrigger>
        </TabsList>

        <StoresTabContent
          inventory={inventory}
          inventoryLoading={inventoryLoading}
          transactions={transactions}
          requisitions={requisitions}
          searchTerm={searchTerm}
          setSearchTerm={(term) => { setSearchTerm(term); setInventoryPage(1); }}
          inventoryMeta={inventoryPageData?.meta}
          onInventoryPageChange={setInventoryPage}
          onProcessRequisition={(reqId, status) => processRequisitionMutation.mutate({ requisitionId: reqId, status })}
        />
        <StoresReportsPanel
          inventory={completeInventory.data}
          isLoading={completeInventory.isLoading}
          error={completeInventory.error}
        />
      </Tabs>

      <StockAdjustmentDialog
        open={isStockDialogOpen}
        onOpenChange={setIsStockDialogOpen}
        stockAction={stockAction}
        stockEntry={stockEntry}
        setStockEntry={setStockEntry}
        inventory={inventory}
        onSubmit={handleStockAdjustment}
        isPending={adjustStockMutation.isPending}
      />
    </Box>
  );
}
