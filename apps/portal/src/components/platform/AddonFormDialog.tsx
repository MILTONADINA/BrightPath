/**
 * Add-on Form Dialog
 * Extracted from SubscriptionStatus.tsx
 */

import Box from "@mui/material/Box";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { AddonFormData } from "@/hooks/useSubscriptionForm";

interface AddonFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  formData: AddonFormData;
  onFormDataChange: (data: AddonFormData) => void;
  onSubmit: () => void;
  isPending: boolean;
}

export function AddonFormDialog({
  open,
  onOpenChange,
  formData,
  onFormDataChange,
  onSubmit,
  isPending,
}: AddonFormDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent sx={{ maxWidth: "xl" }}>
        <DialogHeader>
          <DialogTitle>Create Add-on</DialogTitle>
          <DialogDescription>
            Define a new optional add-on for subscriptions
          </DialogDescription>
        </DialogHeader>
        <Box sx={{ display: "grid", gap: 2 }}>
          <div>
            <Label htmlFor="addon-name">Add-on Name</Label>
            <Input
              id="addon-name"
              value={formData.name}
              onChange={(e) =>
                onFormDataChange({ ...formData, name: e.target.value })
              }
              placeholder="e.g., Extra Storage"
            />
          </div>

          <div>
            <Label htmlFor="addon-description">Description</Label>
            <Textarea
              id="addon-description"
              value={formData.description}
              onChange={(e) =>
                onFormDataChange({ ...formData, description: e.target.value })
              }
              placeholder="Brief description"
            />
          </div>

          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: "repeat(2, 1fr)",
              gap: 2,
            }}
          >
            <div>
              <Label htmlFor="addon-type">Type</Label>
              <Select
                value={formData.addon_type}
                onValueChange={(value) =>
                  onFormDataChange({ ...formData, addon_type: value })
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="capacity">Capacity</SelectItem>
                  <SelectItem value="feature">Feature</SelectItem>
                  <SelectItem value="support">Support</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor="addon-unit">Unit</Label>
              <Input
                id="addon-unit"
                value={formData.unit}
                onChange={(e) =>
                  onFormDataChange({ ...formData, unit: e.target.value })
                }
                placeholder="e.g., GB, users"
              />
            </div>
          </Box>

          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: "repeat(3, 1fr)",
              gap: 2,
            }}
          >
            <div>
              <Label htmlFor="addon-price">Price</Label>
              <Input
                id="addon-price"
                type="number"
                value={formData.base_price}
                onChange={(e) =>
                  onFormDataChange({ ...formData, base_price: e.target.value })
                }
              />
            </div>
            <div>
              <Label htmlFor="addon-currency">Currency</Label>
              <Select
                value={formData.currency}
                onValueChange={(value) =>
                  onFormDataChange({ ...formData, currency: value })
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="KES">KES</SelectItem>
                  <SelectItem value="USD">USD</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor="addon-cycle">Cycle</Label>
              <Select
                value={formData.billing_cycle}
                onValueChange={(value) =>
                  onFormDataChange({ ...formData, billing_cycle: value })
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="monthly">Monthly</SelectItem>
                  <SelectItem value="yearly">Yearly</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </Box>
        </Box>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={onSubmit} disabled={isPending}>
            {isPending ? "Creating..." : "Create Add-on"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
