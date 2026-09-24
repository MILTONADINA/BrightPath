/**
 * Tab content panels for Stores Dashboard
 */
import AssignmentIcon from "@mui/icons-material/Assignment";
import BarChartIcon from "@mui/icons-material/BarChart";
import Inventory2Icon from "@mui/icons-material/Inventory2";
import InventoryIcon from "@mui/icons-material/Inventory";
import SearchIcon from "@mui/icons-material/Search";
import WarningIcon from "@mui/icons-material/Warning";
import SwapVertIcon from "@mui/icons-material/SwapVert";
import AddBoxIcon from "@mui/icons-material/AddBox";
import IndeterminateCheckBoxIcon from "@mui/icons-material/IndeterminateCheckBox";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { TabsContent } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { format } from "date-fns";
import {
  StoreItem,
  StoreTransaction,
  StoreRequisition,
} from "@/hooks/useStores";
import Box from "@mui/material/Box";
import { alpha } from "@mui/material/styles";
import { toast } from "sonner";
import {
  exportStockValuationReport,
  exportMovementReport,
  exportReorderReport,
} from "./storesReports";

interface StoresTabContentProps {
  inventory: StoreItem[] | undefined;
  inventoryLoading: boolean;
  transactions: StoreTransaction[] | undefined;
  requisitions: StoreRequisition[] | undefined;
  searchTerm: string;
  setSearchTerm: (term: string) => void;
  onProcessRequisition: (requisitionId: string, status: string) => void;
}

function getStockStatus(quantity: number, minLevel: number) {
  if (quantity === 0) return { label: "Out of Stock", variant: "destructive" as const };
  if (quantity < minLevel) return { label: "Low Stock", variant: "warning" as const };
  return { label: "In Stock", variant: "default" as const };
}

export function StoresTabContent({
  inventory,
  inventoryLoading,
  transactions,
  requisitions,
  searchTerm,
  setSearchTerm,
  onProcessRequisition,
}: StoresTabContentProps) {
  const hasInventory = !!inventory && inventory.length > 0;
  const hasTransactions = !!transactions && transactions.length > 0;

  const handleStockValuation = () => {
    if (!hasInventory) {
      toast.error("No inventory to report on");
      return;
    }
    exportStockValuationReport(inventory!);
    toast.success("Stock valuation report exported");
  };

  const handleMovementReport = () => {
    if (!hasTransactions) {
      toast.error("No stock movements to report on");
      return;
    }
    exportMovementReport(transactions!);
    toast.success("Movement report exported");
  };

  const handleReorderReport = () => {
    if (!hasInventory) {
      toast.error("No inventory to report on");
      return;
    }
    exportReorderReport(inventory!);
    toast.success("Reorder report exported");
  };

  return (
    <>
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
                <SearchIcon sx={{ position: 'absolute', top: 10, left: 8, height: 16, width: 16, color: 'text.secondary' }} />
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
                    <Box
                      key={item.id}
                      sx={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        p: 2,
                        border: 1,
                        borderRadius: '8px',
                        borderColor: item.current_quantity === 0 ? 'error.light' : item.current_quantity < (item.min_stock_level || 10) ? 'warning.light' : 'divider',
                        bgcolor: item.current_quantity === 0 ? (t) => alpha(t.palette.error.main, 0.08) : item.current_quantity < (item.min_stock_level || 10) ? (t) => alpha(t.palette.warning.main, 0.08) : 'transparent',
                      }}
                    >
                      <div>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                          <Box component="h4" sx={{ fontWeight: 500 }}>{item.name}</Box>
                          <Badge variant={status.variant === "warning" ? "outline" : status.variant}>
                            {status.label}
                          </Badge>
                        </Box>
                        <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                          SKU: {item.sku} &bull; {item.category}
                        </Box>
                        {item.location && (
                          <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Location: {item.location}</Box>
                        )}
                      </div>
                      <Box sx={{ textAlign: 'right' }}>
                        <Box
                          component="p"
                          sx={{
                            fontSize: '1.5rem',
                            fontWeight: 700,
                            color: item.current_quantity === 0 ? 'error.main' : item.current_quantity < (item.min_stock_level || 10) ? 'warning.main' : 'inherit',
                          }}
                        >
                          {item.current_quantity}
                        </Box>
                        <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>{item.unit || "units"}</Box>
                      </Box>
                    </Box>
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
              <SwapVertIcon sx={{ height: 20, width: 20 }} />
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
                        <AddBoxIcon sx={{ height: 20, width: 20, color: 'success.main' }} />
                      ) : (
                        <IndeterminateCheckBoxIcon sx={{ height: 20, width: 20, color: 'error.main' }} />
                      )}
                      <div>
                        <Box component="p" sx={{ fontWeight: 500 }}>{tx.store_item?.name}</Box>
                        <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{tx.reason}</Box>
                        <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                          {format(new Date(tx.created_at), "PP p")}
                          {tx.reference && ` \u2022 Ref: ${tx.reference}`}
                        </Box>
                      </div>
                    </Box>
                    <Box sx={{ textAlign: 'right', fontWeight: 700, color: tx.type === "stock_in" ? 'success.main' : 'error.main' }}>
                      {tx.type === "stock_in" ? "+" : "-"}{tx.quantity}
                    </Box>
                  </Box>
                ))}
              </Box>
            ) : (
              <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                <SwapVertIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 1, opacity: 0.5 }} />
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
                        Quantity: {req.quantity} &bull; {req.department}
                      </Box>
                      <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                        {format(new Date(req.created_at), "PP")} &bull; {req.requested_by}
                      </Box>
                    </div>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => onProcessRequisition(req.id, "rejected")}
                      >
                        Reject
                      </Button>
                      <Button
                        size="sm"
                        onClick={() => onProcessRequisition(req.id, "approved")}
                      >
                        Approve &amp; Issue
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
            <Box sx={{ gridTemplateColumns: { md: 'repeat(3, 1fr)' }, display: 'grid', gap: 2 }}>
              <Button variant="outline" sx={{ height: 80, flexDirection: 'column' }} disabled={!hasInventory} onClick={handleStockValuation}>
                <BarChartIcon sx={{ height: 24, width: 24, mb: 1 }} />
                Stock Valuation
              </Button>
              <Button variant="outline" sx={{ height: 80, flexDirection: 'column' }} disabled={!hasTransactions} onClick={handleMovementReport}>
                <SwapVertIcon sx={{ height: 24, width: 24, mb: 1 }} />
                Movement Report
              </Button>
              <Button variant="outline" sx={{ height: 80, flexDirection: 'column' }} disabled={!hasInventory} onClick={handleReorderReport}>
                <WarningIcon sx={{ height: 24, width: 24, mb: 1 }} />
                Reorder Report
              </Button>
            </Box>
          </CardContent>
        </Card>
      </TabsContent>
    </>
  );
}
