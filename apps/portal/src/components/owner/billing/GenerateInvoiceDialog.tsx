import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchActivePlanInstances, generatePlanInvoice } from "@/lib/api/owner";
import { Box } from "@mui/material";
import { toast } from "sonner";

function currentBillingPeriod() {
  const now = new Date();
  const localDate = (date: Date) =>
    `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
  return {
    start: localDate(new Date(now.getFullYear(), now.getMonth(), 1)),
    end: localDate(new Date(now.getFullYear(), now.getMonth() + 1, 0)),
  };
}

export function GenerateInvoiceDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const queryClient = useQueryClient();
  const initialPeriod = currentBillingPeriod();
  const [selectedPlanInstance, setSelectedPlanInstance] = useState("");
  const [billingPeriodStart, setBillingPeriodStart] = useState(initialPeriod.start);
  const [billingPeriodEnd, setBillingPeriodEnd] = useState(initialPeriod.end);

  // Fetch active plan instances
  const { data: planInstances } = useQuery({
    queryKey: ["active-plan-instances"],
    queryFn: fetchActivePlanInstances,
    enabled: open,
  });

  const generateInvoice = useMutation({
    mutationFn: generatePlanInvoice,
    onSuccess: () => {
      toast.success("Invoice generated");
      onOpenChange(false);
      return queryClient.invalidateQueries({ queryKey: ["subscription-invoices"] });
    },
    onError: (error: Error) => {
      toast.error(`Failed to generate invoice: ${error.message}`);
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !selectedPlanInstance ||
      !billingPeriodStart ||
      !billingPeriodEnd ||
      billingPeriodStart > billingPeriodEnd
    ) {
      return;
    }
    generateInvoice.mutate({
      planInstanceId: selectedPlanInstance,
      billingPeriodStart,
      billingPeriodEnd,
    });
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
              onValueChange={setSelectedPlanInstance}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select plan instance" />
              </SelectTrigger>
              <SelectContent>
                {planInstances?.map((plan) => (
                  <SelectItem key={plan.id} value={plan.id}>
                    {plan.tenant?.name || plan.tenant_id} - {plan.plan_definition?.name || 'Unassigned plan'}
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
              min={billingPeriodStart}
              value={billingPeriodEnd}
              onChange={(e) => setBillingPeriodEnd(e.target.value)}
              required
            />
          </div>

          <Box sx={{ display: 'flex', gap: 1 }}>
            <Button
              type="submit"
              disabled={
                generateInvoice.isPending ||
                !selectedPlanInstance ||
                billingPeriodStart > billingPeriodEnd
              }
            >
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
