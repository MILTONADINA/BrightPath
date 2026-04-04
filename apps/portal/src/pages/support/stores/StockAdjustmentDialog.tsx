/**
 * Stock adjustment dialog for Stores Dashboard
 */
import { Button } from "@/components/ui/button";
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
import { StoreItem } from "@/hooks/useStores";
import Box from "@mui/material/Box";

interface StockEntry {
  itemId: string;
  quantity: string;
  reason: string;
  reference: string;
}

interface StockAdjustmentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  stockAction: "in" | "out";
  stockEntry: StockEntry;
  setStockEntry: (entry: StockEntry) => void;
  inventory: StoreItem[] | undefined;
  onSubmit: () => void;
  isPending: boolean;
}

export function StockAdjustmentDialog({
  open,
  onOpenChange,
  stockAction,
  stockEntry,
  setStockEntry,
  inventory,
  onSubmit,
  isPending,
}: StockAdjustmentDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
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
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            onClick={onSubmit}
            disabled={isPending || !stockEntry.itemId || !stockEntry.quantity || !stockEntry.reason}
          >
            {isPending ? "Processing..." : stockAction === "in" ? "Add Stock" : "Issue Stock"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
