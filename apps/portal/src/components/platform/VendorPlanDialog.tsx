/**
 * Vendor Plan Create/Edit Dialog
 * Extracted from VendorSubscriptionManagement page
 */

import Box from "@mui/material/Box";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import type { PlanFormData } from "@/hooks/useVendorSubscriptions";

interface VendorPlanDialogProps {
  open: boolean;
  isEdit: boolean;
  formData: PlanFormData;
  onFormChange: (data: PlanFormData) => void;
  onSubmit: () => void;
  onClose: () => void;
}

export function VendorPlanDialog({
  open,
  isEdit,
  formData,
  onFormChange,
  onSubmit,
  onClose,
}: VendorPlanDialogProps) {
  const set = (field: keyof PlanFormData, value: string) =>
    onFormChange({ ...formData, [field]: value });

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent sx={{ maxWidth: '2xl', maxHeight: '90vh', overflowY: 'auto' }}>
        <DialogHeader>
          <DialogTitle>
            {isEdit ? "Edit Subscription Plan" : "Create Subscription Plan"}
          </DialogTitle>
          <DialogDescription>
            {isEdit ? "Update the subscription plan details" : "Define a new subscription tier for your customers"}
          </DialogDescription>
        </DialogHeader>
        <Box sx={{ display: 'grid', gap: 2, py: 2 }}>
          <Box sx={{ display: 'grid', gap: 1 }}>
            <Label htmlFor="name">Plan Name</Label>
            <Input
              id="name"
              value={formData.name}
              onChange={(e) => set("name", e.target.value)}
              placeholder="e.g., Starter, Professional, Enterprise"
            />
          </Box>
          <Box sx={{ display: 'grid', gap: 1 }}>
            <Label htmlFor="description">Description</Label>
            <Textarea
              id="description"
              value={formData.description}
              onChange={(e) => set("description", e.target.value)}
              placeholder="Brief description of what's included"
            />
          </Box>
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
            <Box sx={{ display: 'grid', gap: 1 }}>
              <Label htmlFor="tier">Tier</Label>
              <Select value={formData.tier} onValueChange={(v) => set("tier", v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="starter">Starter</SelectItem>
                  <SelectItem value="professional">Professional</SelectItem>
                  <SelectItem value="enterprise">Enterprise</SelectItem>
                  <SelectItem value="custom">Custom</SelectItem>
                </SelectContent>
              </Select>
            </Box>
            <Box sx={{ display: 'grid', gap: 1 }}>
              <Label htmlFor="billing_cycle">Billing Cycle</Label>
              <Select value={formData.billing_cycle} onValueChange={(v) => set("billing_cycle", v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="monthly">Monthly</SelectItem>
                  <SelectItem value="quarterly">Quarterly</SelectItem>
                  <SelectItem value="yearly">Yearly</SelectItem>
                </SelectContent>
              </Select>
            </Box>
          </Box>
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
            <Box sx={{ display: 'grid', gap: 1 }}>
              <Label htmlFor="base_price">Base Price</Label>
              <Input id="base_price" type="number" value={formData.base_price} onChange={(e) => set("base_price", e.target.value)} placeholder="5000" />
            </Box>
            <Box sx={{ display: 'grid', gap: 1 }}>
              <Label htmlFor="currency">Currency</Label>
              <Input id="currency" value={formData.currency} onChange={(e) => set("currency", e.target.value)} placeholder="KES" />
            </Box>
          </Box>
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
            <Box sx={{ display: 'grid', gap: 1 }}>
              <Label htmlFor="max_institutions">Max Institutions</Label>
              <Input id="max_institutions" type="number" value={formData.max_institutions} onChange={(e) => set("max_institutions", e.target.value)} placeholder="1" />
            </Box>
            <Box sx={{ display: 'grid', gap: 1 }}>
              <Label htmlFor="max_students">Max Students</Label>
              <Input id="max_students" type="number" value={formData.max_students} onChange={(e) => set("max_students", e.target.value)} placeholder="200" />
            </Box>
          </Box>
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
            <Box sx={{ display: 'grid', gap: 1 }}>
              <Label htmlFor="max_staff">Max Staff</Label>
              <Input id="max_staff" type="number" value={formData.max_staff} onChange={(e) => set("max_staff", e.target.value)} placeholder="20" />
            </Box>
            <Box sx={{ display: 'grid', gap: 1 }}>
              <Label htmlFor="max_storage_gb">Max Storage (GB)</Label>
              <Input id="max_storage_gb" type="number" value={formData.max_storage_gb} onChange={(e) => set("max_storage_gb", e.target.value)} placeholder="5" />
            </Box>
          </Box>
          <Box sx={{ display: 'grid', gap: 1 }}>
            <Label htmlFor="base_countries">Base Countries (comma-separated)</Label>
            <Input id="base_countries" value={formData.base_countries} onChange={(e) => set("base_countries", e.target.value)} placeholder="KE,UG,TZ,RW" />
          </Box>
          <Box sx={{ display: 'grid', gap: 1 }}>
            <Label htmlFor="pricing_tiers">Country-Specific Pricing (JSON)</Label>
            <Textarea
              id="pricing_tiers"
              value={formData.pricing_tiers}
              onChange={(e) => set("pricing_tiers", e.target.value)}
              placeholder='[{"country_code": "US", "price": 50, "currency": "USD"}]'
              rows={3}
            />
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
              Optional: Define different prices for specific countries
            </Box>
          </Box>
        </Box>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={onSubmit}>
            {isEdit ? "Update Plan" : "Create Plan"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
