import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useState } from "react";
import { useSubscriptionBilling } from "@/hooks/useSubscriptionBilling";
import { useQuery } from "@tanstack/react-query";
import { fetchActivePlanInstances } from "@/lib/api/owner";
import { Box } from "@mui/material";

export function GenerateInvoiceDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { generateInvoice } = useSubscriptionBilling();
  const [selectedPlanInstance, setSelectedPlanInstance] = useState("");
  const [billingPeriodEnd, setBillingPeriodEnd] = useState("");
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");

  interface PlanInstance {
    id: string;
    tenant_id?: string | null;
    monthly_price?: number | null;
    tenants?: { name: string } | null;
    organizations?: { name: string } | null;
    template_snapshot?: { name?: string } | null;
  }
  // Fetch active plan instances
  const { data: planInstances } = useQuery({
    queryKey: ["active-plan-instances"],
    queryFn: async () => {
      const data = await fetchActivePlanInstances();
      return data as unknown as PlanInstance[];
    },
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    // Resolve the tenant from the selected plan instance — the backend invoice
    // endpoint is keyed by tenantId, not by the plan-instance id.
    const plan = planInstances?.find((p) => p.id === selectedPlanInstance);
    const tenantId = plan?.tenant_id ?? "";
    if (!tenantId || !amount || !billingPeriodEnd) return;
    await generateInvoice.mutateAsync({
      tenantId,
      amount: parseFloat(amount),
      description: description || "Subscription invoice",
      due_date: billingPeriodEnd,
    });
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Generate Subscription Invoice</DialogTitle>
        </DialogHeader>

        <Box component="form" onSubmit={handleSubmit} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <div>
            <Label>Plan Instance</Label>
            <Select
              value={selectedPlanInstance}
              onValueChange={(value) => {
                setSelectedPlanInstance(value);
                const plan = planInstances?.find((p) => p.id === value);
                if (plan?.monthly_price != null && !amount) {
                  setAmount(String(plan.monthly_price));
                }
              }}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select plan instance" />
              </SelectTrigger>
              <SelectContent>
                {planInstances?.map((plan) => (
                  <SelectItem key={plan.id} value={plan.id}>
                    {plan.tenants?.name || plan.organizations?.name} - {plan.template_snapshot?.name || 'Custom Plan'}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div>
            <Label>Amount</Label>
            <Input
              type="number"
              step="0.01"
              min="0"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              required
            />
          </div>

          <div>
            <Label>Description</Label>
            <Input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Subscription invoice"
            />
          </div>

          <div>
            <Label>Due Date</Label>
            <Input
              type="date"
              value={billingPeriodEnd}
              onChange={(e) => setBillingPeriodEnd(e.target.value)}
              required
            />
          </div>

          <Box sx={{ display: 'flex', gap: 1 }}>
            <Button type="submit" disabled={generateInvoice.isPending}>
              {generateInvoice.isPending ? "Generating..." : "Generate Invoice"}
            </Button>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
          </Box>
        </Box>
      </DialogContent>
    </Dialog>
  );
}
