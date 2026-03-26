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
  const [billingPeriodStart, setBillingPeriodStart] = useState("");
  const [billingPeriodEnd, setBillingPeriodEnd] = useState("");

  interface PlanInstance {
    id: string;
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
    await generateInvoice.mutateAsync({
      planInstanceId: selectedPlanInstance,
      billingPeriodStart,
      billingPeriodEnd,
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
            <Select value={selectedPlanInstance} onValueChange={setSelectedPlanInstance}>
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
            <Label>Billing Period Start</Label>
            <Input
              type="date"
              value={billingPeriodStart}
              onChange={(e) => setBillingPeriodStart(e.target.value)}
              required
            />
          </div>

          <div>
            <Label>Billing Period End</Label>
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
