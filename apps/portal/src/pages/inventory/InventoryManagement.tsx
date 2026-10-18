import { useState } from "react";
import AddIcon from "@mui/icons-material/Add";
import ErrorIcon from "@mui/icons-material/Error";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { fetchInventoryItems, createInventoryItem } from "@/lib/api/inventory";
import { toOptionalExactMoneyString } from "@/lib/exact-money";
import { useToast } from "@/hooks/useToast";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { PageHeader } from "@/components/shared/PageHeader";
import { ErrorState } from "@/components/shared/ErrorState";
import Box from "@mui/material/Box";
import Pagination from "@mui/material/Pagination";
import TextField from "@mui/material/TextField";

// Type definitions
interface InventoryItem {
    id: string;
    tenant_id: string;
    item_name: string;
    item_code?: string;
    category?: string;
    quantity: number;
    unit?: string;
    // @db.Decimal — arrives as an exact decimal string (INV-MONEY-002).
    unit_price?: string;
    reorder_level?: number;
    location?: string;
    supplier?: string;
    created_at: string;
    updated_at: string;
}

export default function InventoryManagement() {
  const { toast } = useToast();
  const { profile } = useAuth();
  const queryClient = useQueryClient();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [newItem, setNewItem] = useState({
    item_name: "",
    category: "",
    quantity: 0,
    unit: "",
    reorder_level: 10,
    // Held as the user's typed TEXT, not a float: CreateInventoryItemDto
    // guards unit_price with @IsExactMoney, which rejects a JSON number
    // outright (INV-MONEY-002).
    unit_price: "",
  });

  const { data: inventoryPage, isLoading, error, refetch } = useQuery({
    queryKey: ["inventory-items", profile?.tenant_id, page, search],
    queryFn: async () => {
      if (!profile?.tenant_id) throw new Error("No tenant context");
      return fetchInventoryItems({ page, limit: 50, search });
    },
    enabled: !!profile?.tenant_id,
  });
  const items = inventoryPage?.data;

  const addItemMutation = useMutation({
    mutationFn: async (item: typeof newItem) => {
      // An emptied price input emits '' — @IsOptional() only skips
      // null/undefined, so drop the key rather than sending ''. A typed value
      // leaves as an exact decimal string; one that cannot be stored exactly
      // at 2dp throws here instead of being rounded into a wrong amount.
      return createInventoryItem({
        ...item,
        unit_price: toOptionalExactMoneyString(item.unit_price.trim(), 'Unit price'),
      });
    },
    onSuccess: () => {
      toast({ title: "Item added successfully" });
      setIsDialogOpen(false);
      setNewItem({
        item_name: "",
        category: "",
        quantity: 0,
        unit: "",
        reorder_level: 10,
        unit_price: "",
      });
      return queryClient.invalidateQueries({ queryKey: ["inventory-items"] });
    },
    onError: (error: Error) => {
      toast({ title: "Error adding item", description: error.message, variant: "destructive" });
    },
  });

  if (isLoading) return <LoadingSpinner />;
  // INV-TRUTH-001: a failed inventory read is unknown, not a genuine empty stock list.
  if (error) return <ErrorState error={error} title="Inventory unavailable" retry={() => void refetch()} />;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader
        title="Inventory Management"
        description="Track and manage school inventory items"
      />

      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end' }}>
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button>
              <AddIcon sx={{ height: 16, width: 16, mr: 1 }} />
              Add Item
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Add New Item</DialogTitle>
            </DialogHeader>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <div>
                <Label>Item Name</Label>
                <Input
                  value={newItem.item_name}
                  onChange={(e) => setNewItem({ ...newItem, item_name: e.target.value })}
                />
              </div>
              <div>
                <Label>Category</Label>
                <Input
                  value={newItem.category}
                  onChange={(e) => setNewItem({ ...newItem, category: e.target.value })}
                />
              </div>
              <div>
                <Label>Quantity</Label>
                <Input
                  type="number"
                  value={newItem.quantity}
                  onChange={(e) => setNewItem({ ...newItem, quantity: parseInt(e.target.value) })}
                />
              </div>
              <div>
                <Label>Unit</Label>
                <Input
                  value={newItem.unit}
                  onChange={(e) => setNewItem({ ...newItem, unit: e.target.value })}
                  placeholder="e.g., pieces, boxes, kg"
                />
              </div>
              <div>
                <Label>Reorder Level</Label>
                <Input
                  type="number"
                  value={newItem.reorder_level}
                  onChange={(e) => setNewItem({ ...newItem, reorder_level: parseInt(e.target.value) })}
                />
              </div>
              <div>
                <Label>Unit Price</Label>
                <Input
                  type="number"
                  step="0.01"
                  value={newItem.unit_price}
                  onChange={(e) => setNewItem({ ...newItem, unit_price: e.target.value })}
                />
              </div>
              <Button onClick={() => addItemMutation.mutate(newItem)} sx={{ width: '100%' }}>
                Add Item
              </Button>
            </Box>
          </DialogContent>
        </Dialog>
      </Box>

      <Card>
        <CardHeader>
          <CardTitle>Inventory Items</CardTitle>
          <CardDescription>Monitor stock levels and reorder alerts</CardDescription>
        </CardHeader>
        <CardContent>
          <TextField
            label="Search inventory"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
            size="small"
            sx={{ mb: 2, maxWidth: 420 }}
          />
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Item Name</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>Quantity</TableHead>
                <TableHead>Unit Price</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={5} sx={{ textAlign: 'center' }}>Loading...</TableCell>
                </TableRow>
              ) : items?.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} sx={{ textAlign: 'center' }}>No items found</TableCell>
                </TableRow>
              ) : (
                items?.map((item: InventoryItem) => (
                  <TableRow key={item.id}>
                    <TableCell sx={{ fontWeight: 500 }}>{item.item_name}</TableCell>
                    <TableCell>{item.category || '-'}</TableCell>
                    <TableCell>
                      {item.quantity} {item.unit || ''}
                    </TableCell>
                    <TableCell>{item.unit_price || 0}</TableCell>
                    <TableCell>
                      {item.quantity <= (item.reorder_level || 0) ? (
                        <Badge variant="destructive" sx={{ display: 'flex', alignItems: 'center', gap: 0.5, width: 'fit-content' }}>
                          <ErrorIcon sx={{ height: 12, width: 12 }} />
                          Low Stock
                        </Badge>
                      ) : (
                        <Badge variant="default">In Stock</Badge>
                      )}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
          {inventoryPage && inventoryPage.meta.total > inventoryPage.meta.limit && (
            <Pagination
              page={inventoryPage.meta.page}
              count={Math.ceil(inventoryPage.meta.total / inventoryPage.meta.limit)}
              onChange={(_event, nextPage) => setPage(nextPage)}
              sx={{ mt: 2, display: "flex", justifyContent: "center" }}
            />
          )}
        </CardContent>
      </Card>
    </Box>
  );
}
