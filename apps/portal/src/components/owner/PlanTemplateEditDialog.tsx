import { useEffect, useState } from "react";
import { Box } from "@mui/material";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type {
  PlanTemplateRow,
  UpdatePlanTemplateInput,
} from "@/lib/api/owner";
import { templateMonthly, toMinor } from "./plan-money";

interface PlanTemplateEditDialogProps {
  template: PlanTemplateRow | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSave: (id: string, input: UpdatePlanTemplateInput) => void;
  isSaving: boolean;
}

export function PlanTemplateEditDialog({
  template,
  open,
  onOpenChange,
  onSave,
  isSaving,
}: PlanTemplateEditDialogProps) {
  const [name, setName] = useState("");
  const [status, setStatus] = useState("draft");
  const [monthly, setMonthly] = useState("");
  const stored = templateMonthly(template?.pricing, template?.currency);
  const { currency } = stored;
  const typedMinor = currency ? toMinor(monthly, currency) : null;
  const badPrice = monthly !== "" && currency !== null && typedMinor === null;

  useEffect(() => {
    if (template) {
      setName(template.name);
      setStatus(template.status);
      setMonthly(templateMonthly(template.pricing, template.currency).amount ?? "");
    }
  }, [template]);

  const handleSave = () => {
    if (!template) return;
    const input: UpdatePlanTemplateInput = { name: name.trim(), status };
    // Only a changed price is sent: a rename never rewrites stored money.
    if (currency && typedMinor !== null && monthly !== (stored.amount ?? "")) {
      const { base_monthly: _old, base_annual: _year, base_yearly: _yearly, ...kept } = template.pricing ?? {};
      input.currency = currency;
      input.pricing = { ...kept, base_monthly_minor: typedMinor.toString() };
    }
    onSave(template.id, input);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Edit Plan Template</DialogTitle>
          <DialogDescription>
            Update the plan name, status, and base monthly price.
          </DialogDescription>
        </DialogHeader>
        <Box sx={{ display: "flex", flexDirection: "column", gap: 2, py: 1 }}>
          <Box>
            <Label htmlFor="plan-name">Plan Name</Label>
            <Input
              id="plan-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </Box>
          <Box>
            <Label htmlFor="plan-status">Status</Label>
            <Select value={status} onValueChange={setStatus}>
              <SelectTrigger id="plan-status">
                <SelectValue placeholder="Select status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="draft">Draft</SelectItem>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="archived">Archived</SelectItem>
              </SelectContent>
            </Select>
          </Box>
          <Box>
            <Label htmlFor="plan-monthly">
              Base Price (Monthly, {currency ?? "currency unavailable"})
            </Label>
            <Input
              id="plan-monthly"
              inputMode="decimal"
              aria-invalid={badPrice}
              value={monthly}
              onChange={(e) => setMonthly(e.target.value)}
            />
          </Box>
          {badPrice && (
            <Box role="alert" sx={{ color: "error.main", fontSize: "0.875rem" }}>
              Enter digits only, no finer than the smallest unit of {currency}.
            </Box>
          )}
          {!currency && (
            <Box role="alert" sx={{ color: "error.main", fontSize: "0.875rem" }}>
              This template has no valid currency. Add one through the authoritative plan catalogue before changing its price.
            </Box>
          )}
        </Box>
        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={isSaving}
          >
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={isSaving || !name.trim() || !currency || badPrice}>
            {isSaving ? "Saving..." : "Save Changes"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
