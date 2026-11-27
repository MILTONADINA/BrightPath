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

interface PlanTemplateEditDialogProps {
  template: PlanTemplateRow | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSave: (id: string, input: UpdatePlanTemplateInput) => void;
  isSaving: boolean;
}

function readMonthly(pricing: Record<string, unknown> | undefined): string {
  if (
    pricing &&
    typeof pricing === "object" &&
    "base_monthly" in pricing &&
    pricing.base_monthly != null
  ) {
    return String(Number(pricing.base_monthly));
  }
  return "";
}

function readCurrency(pricing: Record<string, unknown> | undefined): string | null {
  const value = pricing?.currency;
  if (typeof value !== "string") return null;
  const code = value.trim().toUpperCase();
  return /^[A-Z]{3}$/.test(code) ? code : null;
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
  const currency = readCurrency(template?.pricing);

  useEffect(() => {
    if (template) {
      setName(template.name);
      setStatus(template.status);
      setMonthly(readMonthly(template.pricing));
    }
  }, [template]);

  const handleSave = () => {
    if (!template) return;
    const input: UpdatePlanTemplateInput = { name: name.trim(), status };
    const parsed = Number(monthly);
    if (monthly !== "" && !Number.isNaN(parsed)) {
      input.pricing = { ...(template.pricing || {}), base_monthly: parsed };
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
              type="number"
              min={0}
              value={monthly}
              onChange={(e) => setMonthly(e.target.value)}
            />
          </Box>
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
          <Button onClick={handleSave} disabled={isSaving || !name.trim() || !currency}>
            {isSaving ? "Saving..." : "Save Changes"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
