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
import type { PlanFormData, AddonFormData } from "@/hooks/useSubscriptionForm";

interface PlanFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  formData: PlanFormData;
  onFormDataChange: (data: PlanFormData) => void;
  onSubmit: () => void;
  isPending: boolean;
  submitLabel: string;
  pendingLabel: string;
  idPrefix?: string;
}

export function PlanFormDialog({
  open,
  onOpenChange,
  title,
  description,
  formData,
  onFormDataChange,
  onSubmit,
  isPending,
  submitLabel,
  pendingLabel,
  idPrefix = "",
}: PlanFormDialogProps) {
  const prefix = idPrefix ? `${idPrefix}-` : "";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        sx={{ maxWidth: "2xl", maxHeight: "90vh", overflowY: "auto" }}
      >
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <Box sx={{ display: "grid", gap: 2 }}>
          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: "repeat(2, 1fr)",
              gap: 2,
            }}
          >
            <div>
              <Label htmlFor={`${prefix}name`}>Plan Name</Label>
              <Input
                id={`${prefix}name`}
                value={formData.name}
                onChange={(e) =>
                  onFormDataChange({ ...formData, name: e.target.value })
                }
                placeholder="e.g., Starter Plan"
              />
            </div>
            <div>
              <Label htmlFor={`${prefix}tier`}>Tier</Label>
              <Select
                value={formData.tier}
                onValueChange={(value) =>
                  onFormDataChange({ ...formData, tier: value })
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="free">Free</SelectItem>
                  <SelectItem value="starter">Starter</SelectItem>
                  <SelectItem value="professional">Professional</SelectItem>
                  <SelectItem value="enterprise">Enterprise</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </Box>

          <div>
            <Label htmlFor={`${prefix}description`}>Description</Label>
            <Textarea
              id={`${prefix}description`}
              value={formData.description}
              onChange={(e) =>
                onFormDataChange({ ...formData, description: e.target.value })
              }
              placeholder="Brief description of the plan"
            />
          </div>

          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: "repeat(3, 1fr)",
              gap: 2,
            }}
          >
            <div>
              <Label htmlFor={`${prefix}base_price`}>Base Price</Label>
              <Input
                id={`${prefix}base_price`}
                type="number"
                value={formData.base_price}
                onChange={(e) =>
                  onFormDataChange({ ...formData, base_price: e.target.value })
                }
                placeholder="0.00"
              />
            </div>
            <div>
              <Label htmlFor={`${prefix}currency`}>Currency</Label>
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
                  <SelectItem value="EUR">EUR</SelectItem>
                  <SelectItem value="GBP">GBP</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor={`${prefix}billing_cycle`}>Billing Cycle</Label>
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

          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: "repeat(2, 1fr)",
              gap: 2,
            }}
          >
            <div>
              <Label htmlFor={`${prefix}max_institutions`}>
                Max Institutions
              </Label>
              <Input
                id={`${prefix}max_institutions`}
                type="number"
                value={formData.max_institutions}
                onChange={(e) =>
                  onFormDataChange({
                    ...formData,
                    max_institutions: e.target.value,
                  })
                }
                placeholder="e.g., 5"
              />
            </div>
            <div>
              <Label htmlFor={`${prefix}max_students`}>Max Students</Label>
              <Input
                id={`${prefix}max_students`}
                type="number"
                value={formData.max_students}
                onChange={(e) =>
                  onFormDataChange({
                    ...formData,
                    max_students: e.target.value,
                  })
                }
                placeholder="e.g., 1000"
              />
            </div>
          </Box>

          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: "repeat(2, 1fr)",
              gap: 2,
            }}
          >
            <div>
              <Label htmlFor={`${prefix}max_staff`}>Max Staff</Label>
              <Input
                id={`${prefix}max_staff`}
                type="number"
                value={formData.max_staff}
                onChange={(e) =>
                  onFormDataChange({ ...formData, max_staff: e.target.value })
                }
                placeholder="e.g., 50"
              />
            </div>
            <div>
              <Label htmlFor={`${prefix}max_storage_gb`}>
                Max Storage (GB)
              </Label>
              <Input
                id={`${prefix}max_storage_gb`}
                type="number"
                value={formData.max_storage_gb}
                onChange={(e) =>
                  onFormDataChange({
                    ...formData,
                    max_storage_gb: e.target.value,
                  })
                }
                placeholder="e.g., 10"
              />
            </div>
          </Box>

          {formData.base_countries !== undefined && (
            <div>
              <Label htmlFor={`${prefix}base_countries`}>
                Base Countries (comma-separated)
              </Label>
              <Input
                id={`${prefix}base_countries`}
                value={formData.base_countries}
                onChange={(e) =>
                  onFormDataChange({
                    ...formData,
                    base_countries: e.target.value,
                  })
                }
                placeholder="KE,UG,TZ,RW"
              />
            </div>
          )}
        </Box>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={onSubmit} disabled={isPending}>
            {isPending ? pendingLabel : submitLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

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
