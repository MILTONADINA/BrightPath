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
    <div className="container mx-auto p-6 space-y-6">
      {/* Header */}
      <div className="flex justify-between items-start">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Store Keeper Dashboard</h1>
          <p className="text-muted-foreground">
            Inventory management, stock control, and requisitions
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => openStockDialog("out")}>
            <PackageMinus className="mr-2 h-4 w-4" />
            Stock Out
          </Button>
          <Button onClick={() => openStockDialog("in")}>
            <PackagePlus className="mr-2 h-4 w-4" />
            Stock In
          </Button>
        </div>
      </div>

      {/* Alerts */}
      {(stats?.lowStock || 0) > 0 && (
        <Card className="border-orange-200 bg-orange-50">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-orange-800">
              <WarningIcon className="h-5 w-5" />
              {stats?.lowStock} Item{(stats?.lowStock || 0) > 1 ? "s" : ""} Running Low
              {stats?.outOfStock && stats.outOfStock > 0 && ` • ${stats.outOfStock} Out of Stock`}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Button size="sm" variant="outline" className="bg-white">
              View Low Stock Items
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Stats Grid */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {statCards.map((stat) => (
          <Card key={stat.label}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">{stat.label}</CardTitle>
              <stat.icon className={`h-4 w-4 ${stat.color}`} />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {statsLoading ? "..." : stat.value}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Main Content */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="inventory">Inventory</TabsTrigger>
          <TabsTrigger value="transactions">Transactions</TabsTrigger>
          <TabsTrigger value="requisitions">Requisitions</TabsTrigger>
          <TabsTrigger value="reports">Reports</TabsTrigger>
        </TabsList>

        <TabsContent value="inventory" className="space-y-4">
          <Card>
            <CardHeader>
              <div className="flex justify-between items-center">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <Inventory2Icon className="h-5 w-5" />
                    Store Inventory
                  </CardTitle>
                  <CardDescription>All items in storage</CardDescription>
                </div>
                <div className="relative">
                  <SearchIcon className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Search items..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="pl-8 w-72"
                  />
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {inventoryLoading ? (
                <p>Loading inventory...</p>
              ) : inventory && inventory.length > 0 ? (
                <div className="space-y-3">
                  {inventory.map((item: StoreItem) => {
                    const status = getStockStatus(item.current_quantity, item.min_stock_level || 10);
                    return (
                      <div
                        key={item.id}
                        className={`flex items-center justify-between p-4 border rounded-lg ${item.current_quantity === 0 ? "border-red-200 bg-red-50" : item.current_quantity < (item.min_stock_level || 10) ? "border-orange-200 bg-orange-50" : ""}`}
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <h4 className="font-medium">{item.name}</h4>
                            <Badge variant={status.variant === "warning" ? "outline" : status.variant}>
                              {status.label}
                            </Badge>
                          </div>
                          <p className="text-sm text-muted-foreground">
                            SKU: {item.sku} • {item.category}
                          </p>
                          {item.location && (
                            <p className="text-xs text-muted-foreground">Location: {item.location}</p>
                          )}
                        </div>
                        <div className="text-right">
                          <p className={`text-2xl font-bold ${item.current_quantity === 0 ? "text-red-600" : item.current_quantity < (item.min_stock_level || 10) ? "text-orange-600" : ""}`}>
                            {item.current_quantity}
                          </p>
                          <p className="text-xs text-muted-foreground">{item.unit || "units"}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="text-center py-8 text-muted-foreground">
                  <InventoryIcon className="h-12 w-12 mx-auto mb-2 opacity-50" />
                  <p>{searchTerm ? `No items found matching "${searchTerm}"` : "No items in inventory"}</p>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="transactions">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ArrowUpDown className="h-5 w-5" />
                Stock Transactions
              </CardTitle>
              <CardDescription>Recent stock movements</CardDescription>
            </CardHeader>
            <CardContent>
              {transactions && transactions.length > 0 ? (
                <div className="space-y-3">
                  {transactions.map((tx: StoreTransaction) => (
                    <div
                      key={tx.id}
                      className="flex items-center justify-between p-4 border rounded-lg"
                    >
                      <div className="flex items-center gap-3">
                        {tx.type === "stock_in" ? (
                          <PackagePlus className="h-5 w-5 text-green-600" />
                        ) : (
                          <PackageMinus className="h-5 w-5 text-red-600" />
                        )}
                        <div>
                          <p className="font-medium">{tx.store_item?.name}</p>
                          <p className="text-sm text-muted-foreground">{tx.reason}</p>
                          <p className="text-xs text-muted-foreground">
                            {format(new Date(tx.created_at), "PP p")}
                            {tx.reference && ` • Ref: ${tx.reference}`}
                          </p>
                        </div>
                      </div>
                      <div className={`text-right font-bold ${tx.type === "stock_in" ? "text-green-600" : "text-red-600"}`}>
                        {tx.type === "stock_in" ? "+" : "-"}{tx.quantity}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8 text-muted-foreground">
                  <ArrowUpDown className="h-12 w-12 mx-auto mb-2 opacity-50" />
                  <p>No transactions recorded</p>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="requisitions">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <AssignmentIcon className="h-5 w-5" />
                Pending Requisitions
              </CardTitle>
              <CardDescription>Item requests from departments</CardDescription>
            </CardHeader>
            <CardContent>
              {requisitions && requisitions.length > 0 ? (
                <div className="space-y-3">
                  {requisitions.map((req: StoreRequisition) => (
                    <div
                      key={req.id}
                      className="flex items-center justify-between p-4 border rounded-lg"
                    >
                      <div>
                        <p className="font-medium">{req.item_name}</p>
                        <p className="text-sm text-muted-foreground">
                          Quantity: {req.quantity} • {req.department}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {format(new Date(req.created_at), "PP")} • {req.requested_by}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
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
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8 text-muted-foreground">
                  <AssignmentIcon className="h-12 w-12 mx-auto mb-2 opacity-50" />
                  <p>No pending requisitions</p>
                </div>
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
              <div className="grid gap-4 md:grid-cols-3">
                <Button variant="outline" className="h-20 flex-col">
                  <BarChartIcon className="h-6 w-6 mb-2" />
                  Stock Valuation
                </Button>
                <Button variant="outline" className="h-20 flex-col">
                  <ArrowUpDown className="h-6 w-6 mb-2" />
                  Movement Report
                </Button>
                <Button variant="outline" className="h-20 flex-col">
                  <WarningIcon className="h-6 w-6 mb-2" />
                  Reorder Report
                </Button>
              </div>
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
          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium">Item</label>
              <Select
                value={stockEntry.itemId}
                onValueChange={(value) => setStockEntry({ ...stockEntry, itemId: value })}
              >
                <SelectTrigger className="mt-1">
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
              <label className="text-sm font-medium">Quantity</label>
              <Input
                type="number"
                value={stockEntry.quantity}
                onChange={(e) => setStockEntry({ ...stockEntry, quantity: e.target.value })}
                placeholder="Enter quantity"
                className="mt-1"
              />
            </div>
            <div>
              <label className="text-sm font-medium">Reason</label>
              <Select
                value={stockEntry.reason}
                onValueChange={(value) => setStockEntry({ ...stockEntry, reason: value })}
              >
                <SelectTrigger className="mt-1">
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
              <label className="text-sm font-medium">Reference (Optional)</label>
              <Input
                value={stockEntry.reference}
                onChange={(e) => setStockEntry({ ...stockEntry, reference: e.target.value })}
                placeholder="PO number, Requisition ID, etc."
                className="mt-1"
              />
            </div>
          </div>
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
    </div>
  );
}
