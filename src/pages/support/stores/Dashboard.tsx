import { useState } from "react";
import AssignmentIcon from "@mui/icons-material/Assignment";
import BarChartIcon from "@mui/icons-material/BarChart";
import Inventory2Icon from "@mui/icons-material/Inventory2";
import InventoryIcon from "@mui/icons-material/Inventory";
import SearchIcon from "@mui/icons-material/Search";
import WarningIcon from "@mui/icons-material/Warning";
import { ErrorState } from "@/components/shared/ErrorState";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { format } from "date-fns";
import {
  useStoresStats,
  useStoreItems,
  useStoreTransactions,
  useStoreRequisitions,
  useAdjustStock,
  useProcessRequisition,
  StoreItem,
  StoreTransaction,
  StoreRequisition,
} from "@/hooks/useStores";
import { useTranslation } from "react-i18next";
import Box from "@mui/material/Box";

export default function StoresDashboard() {
  const { t } = useTranslation('pages');
  const [activeTab, setActiveTab] = useState("inventory");
  const [searchTerm, setSearchTerm] = useState("");
  const [isStockDialogOpen, setIsStockDialogOpen] = useState(false);
  const [stockAction, setStockAction] = useState<"in" | "out">("in");
  const [stockEntry, setStockEntry] = useState({
    itemId: "",
    quantity: "",
    reason: "",
    reference: "",
  });

  // Use hooks instead of direct Supabase calls
  const { data: stats, isLoading: statsLoading, error: statsError } = useStoresStats();
  const { data: inventory, isLoading: inventoryLoading, error: inventoryError } = useStoreItems(searchTerm || undefined, 50);
  const { data: transactions, error: transactionsError } = useStoreTransactions(20);
  const { data: requisitions, error: requisitionsError } = useStoreRequisitions('pending');
  
  const adjustStockMutation = useAdjustStock();
  const processRequisitionMutation = useProcessRequisition();

  const handleStockAdjustment = () => {
    const item = inventory?.find((i) => i.id === stockEntry.itemId);
    if (!item) return;

    adjustStockMutation.mutate({
      itemId: stockEntry.itemId,
      currentQuantity: item.current_quantity,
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

  const getStockStatus = (quantity: number, minLevel: number) => {
    if (quantity === 0) return { label: "Out of Stock", variant: "destructive" as const };
    if (quantity < minLevel) return { label: "Low Stock", variant: "warning" as const };
    return { label: "In Stock", variant: "default" as const };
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
          <Box component="h1" className="tracking-tight" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Store Keeper Dashboard</Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>
            Inventory management, stock control, and requisitions
          </Box>
        </div>
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button variant="outline" onClick={() => openStockDialog("out")}>
            <PackageMinus sx={{ mr: 1, height: 16, width: 16 }} />
            Stock Out
          </Button>
          <Button onClick={() => openStockDialog("in")}>
            <PackagePlus sx={{ mr: 1, height: 16, width: 16 }} />
            Stock In
          </Button>
        </Box>
      </Box>

      {/* Alerts */}
      {(stats?.lowStock || 0) > 0 && (
        <Card className="border-orange-200" sx={{ bgcolor: 'warning.light' }}>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1, color: 'warning.main' }}>
              <WarningIcon sx={{ height: 20, width: 20 }} />
              {stats?.lowStock} Item{(stats?.lowStock || 0) > 1 ? "s" : ""} Running Low
              {stats?.outOfStock && stats.outOfStock > 0 && ` • ${stats.outOfStock} Out of Stock`}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Button size="sm" variant="outline" sx={{ bgcolor: 'background.paper' }}>
              View Low Stock Items
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Stats Grid */}
      <Box sx={{ gridTemplateColumns: { lg: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        {statCards.map((stat) => (
          <Card key={stat.label}>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>{stat.label}</CardTitle>
              <stat.icon className={`h-4 w-4 ${stat.color}`} />
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
                {statsLoading ? "..." : stat.value}
              </Box>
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

        <TabsContent value="inventory" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Card>
            <CardHeader>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <Inventory2Icon sx={{ height: 20, width: 20 }} />
                    Store Inventory
                  </CardTitle>
                  <CardDescription>All items in storage</CardDescription>
                </div>
                <Box sx={{ position: 'relative' }}>
                  <SearchIcon className="top-2.5" sx={{ position: 'absolute', left: 8, height: 16, width: 16, color: 'text.secondary' }} />
                  <Input
                    placeholder="Search items..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    sx={{ pl: 4, width: 288 }}
                  />
                </Box>
              </Box>
            </CardHeader>
            <CardContent>
              {inventoryLoading ? (
                <p>Loading inventory...</p>
              ) : inventory && inventory.length > 0 ? (
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                  {inventory.map((item: StoreItem) => {
                    const status = getStockStatus(item.current_quantity, item.min_stock_level || 10);
                    return (
                      <div
                        key={item.id}
                        className={`flex items-center justify-between p-4 border rounded-lg ${item.current_quantity === 0 ? "border-red-200 bg-red-50" : item.current_quantity < (item.min_stock_level || 10) ? "border-orange-200 bg-orange-50" : ""}`}
                      >
                        <div>
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                            <Box component="h4" sx={{ fontWeight: 500 }}>{item.name}</Box>
                            <Badge variant={status.variant === "warning" ? "outline" : status.variant}>
                              {status.label}
                            </Badge>
                          </Box>
                          <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                            SKU: {item.sku} • {item.category}
                          </Box>
                          {item.location && (
                            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Location: {item.location}</Box>
                          )}
                        </div>
                        <Box sx={{ textAlign: 'right' }}>
                          <p className={`text-2xl font-bold ${item.current_quantity === 0 ? "text-red-600" : item.current_quantity < (item.min_stock_level || 10) ? "text-orange-600" : ""}`}>
                            {item.current_quantity}
                          </p>
                          <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>{item.unit || "units"}</Box>
                        </Box>
                      </div>
                    );
                  })}
                </Box>
              ) : (
                <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                  <InventoryIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 1, opacity: 0.5 }} />
                  <p>{searchTerm ? `No items found matching "${searchTerm}"` : "No items in inventory"}</p>
                </Box>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="transactions">
          <Card>
            <CardHeader>
              <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <ArrowUpDown sx={{ height: 20, width: 20 }} />
                Stock Transactions
              </CardTitle>
              <CardDescription>Recent stock movements</CardDescription>
            </CardHeader>
            <CardContent>
              {transactions && transactions.length > 0 ? (
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                  {transactions.map((tx: StoreTransaction) => (
                    <Box
                      key={tx.id} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 2, border: 1, borderColor: 'divider', borderRadius: '8px' }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                        {tx.type === "stock_in" ? (
                          <PackagePlus sx={{ height: 20, width: 20, color: 'success.main' }} />
                        ) : (
                          <PackageMinus sx={{ height: 20, width: 20, color: 'error.main' }} />
                        )}
                        <div>
                          <Box component="p" sx={{ fontWeight: 500 }}>{tx.store_item?.name}</Box>
                          <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{tx.reason}</Box>
                          <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                            {format(new Date(tx.created_at), "PP p")}
                            {tx.reference && ` • Ref: ${tx.reference}`}
                          </Box>
                        </div>
                      </Box>
                      <div className={`text-right font-bold ${tx.type === "stock_in" ? "text-green-600" : "text-red-600"}`}>
                        {tx.type === "stock_in" ? "+" : "-"}{tx.quantity}
                      </div>
                    </Box>
                  ))}
                </Box>
              ) : (
                <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                  <ArrowUpDown sx={{ height: 48, width: 48, mx: 'auto', mb: 1, opacity: 0.5 }} />
                  <p>No transactions recorded</p>
                </Box>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="requisitions">
          <Card>
            <CardHeader>
              <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <AssignmentIcon sx={{ height: 20, width: 20 }} />
                Pending Requisitions
              </CardTitle>
              <CardDescription>Item requests from departments</CardDescription>
            </CardHeader>
            <CardContent>
              {requisitions && requisitions.length > 0 ? (
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                  {requisitions.map((req: StoreRequisition) => (
                    <Box
                      key={req.id} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 2, border: 1, borderColor: 'divider', borderRadius: '8px' }}>
                      <div>
                        <Box component="p" sx={{ fontWeight: 500 }}>{req.item_name}</Box>
                        <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                          Quantity: {req.quantity} • {req.department}
                        </Box>
                        <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                          {format(new Date(req.created_at), "PP")} • {req.requested_by}
                        </Box>
                      </div>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => processRequisitionMutation.mutate({ requisitionId: req.id, status: "rejected" })}
                        >
                          Reject
                        </Button>
                        <Button
                          size="sm"
                          onClick={() => processRequisitionMutation.mutate({ requisitionId: req.id, status: "approved" })}
                        >
                          Approve & Issue
                        </Button>
                      </Box>
                    </Box>
                  ))}
                </Box>
              ) : (
                <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                  <AssignmentIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 1, opacity: 0.5 }} />
                  <p>No pending requisitions</p>
                </Box>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="reports">
          <Card>
            <CardHeader>
              <CardTitle>Inventory Reports</CardTitle>
              <CardDescription>Generate stock and usage reports</CardDescription>
            </CardHeader>
            <CardContent>
              <Box sx={{ gridTemplateColumns: { md: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 2 }}>
                <Button variant="outline" sx={{ height: 80, flexDirection: 'column' }}>
                  <BarChartIcon sx={{ height: 24, width: 24, mb: 1 }} />
                  Stock Valuation
                </Button>
                <Button variant="outline" sx={{ height: 80, flexDirection: 'column' }}>
                  <ArrowUpDown sx={{ height: 24, width: 24, mb: 1 }} />
                  Movement Report
                </Button>
                <Button variant="outline" sx={{ height: 80, flexDirection: 'column' }}>
                  <WarningIcon sx={{ height: 24, width: 24, mb: 1 }} />
                  Reorder Report
                </Button>
              </Box>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Stock Dialog */}
      <Dialog open={isStockDialogOpen} onOpenChange={setIsStockDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{stockAction === "in" ? "Stock In" : "Stock Out"}</DialogTitle>
            <DialogDescription>
              {stockAction === "in" ? "Add items to inventory" : "Issue items from inventory"}
            </DialogDescription>
          </DialogHeader>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <div>
              <label sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Item</label>
              <Select
                value={stockEntry.itemId}
                onValueChange={(value) => setStockEntry({ ...stockEntry, itemId: value })}
              >
                <SelectTrigger sx={{ mt: 0.5 }}>
                  <SelectValue placeholder="Select item" />
                </SelectTrigger>
                <SelectContent>
                  {inventory?.map((item: StoreItem) => (
                    <SelectItem key={item.id} value={item.id}>
                      {item.name} ({item.current_quantity} in stock)
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <label sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Quantity</label>
              <Input
                type="number"
                value={stockEntry.quantity}
                onChange={(e) => setStockEntry({ ...stockEntry, quantity: e.target.value })}
                placeholder="Enter quantity"
                sx={{ mt: 0.5 }}
              />
            </div>
            <div>
              <label sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Reason</label>
              <Select
                value={stockEntry.reason}
                onValueChange={(value) => setStockEntry({ ...stockEntry, reason: value })}
              >
                <SelectTrigger sx={{ mt: 0.5 }}>
                  <SelectValue placeholder="Select reason" />
                </SelectTrigger>
                <SelectContent>
                  {stockAction === "in" ? (
                    <>
                      <SelectItem value="purchase">New Purchase</SelectItem>
                      <SelectItem value="donation">Donation</SelectItem>
                      <SelectItem value="return">Return</SelectItem>
                      <SelectItem value="adjustment">Adjustment</SelectItem>
                    </>
                  ) : (
                    <>
                      <SelectItem value="requisition">Department Requisition</SelectItem>
                      <SelectItem value="consumption">Direct Use</SelectItem>
                      <SelectItem value="damaged">Damaged</SelectItem>
                      <SelectItem value="expired">Expired</SelectItem>
                      <SelectItem value="adjustment">Adjustment</SelectItem>
                    </>
                  )}
                </SelectContent>
              </Select>
            </div>
            <div>
              <label sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Reference (Optional)</label>
              <Input
                value={stockEntry.reference}
                onChange={(e) => setStockEntry({ ...stockEntry, reference: e.target.value })}
                placeholder="PO number, Requisition ID, etc."
                sx={{ mt: 0.5 }}
              />
            </div>
          </Box>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsStockDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleStockAdjustment}
              disabled={adjustStockMutation.isPending || !stockEntry.itemId || !stockEntry.quantity || !stockEntry.reason}
            >
              {adjustStockMutation.isPending ? "Processing..." : stockAction === "in" ? "Add Stock" : "Issue Stock"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Box>
  );
}
