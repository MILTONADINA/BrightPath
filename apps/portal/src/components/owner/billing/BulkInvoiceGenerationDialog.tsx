import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { onActivate } from "@/lib/a11y/activate";
import CircularProgress from "@mui/material/CircularProgress";
import DescriptionIcon from "@mui/icons-material/Description";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  fetchActivePlanInstances,
  generatePlanInvoice,
  type OwnerPlanInstance,
} from "@/lib/api/owner";
import { Checkbox } from "@/components/ui/checkbox";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Box } from "@mui/material";
import { PLAN_CATALOG_CURRENCY } from "@/lib/platform-billing";
import { localMonthDateRange } from "@/lib/local-date";
import { formatDbDate } from "@/lib/db-calendar-date";

const planPriceForCycle = (instance: OwnerPlanInstance): string | null => {
  const cycle = instance.billing_cycle?.toLowerCase();
  if (cycle === "monthly" || cycle === "month") {
    return instance.plan_definition?.monthly_price ?? null;
  }
  if (cycle === "annual" || cycle === "yearly" || cycle === "year") {
    return instance.plan_definition?.yearly_price ?? null;
  }
  return null;
};

export function BulkInvoiceGenerationDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const queryClient = useQueryClient();
  const [selectedInstances, setSelectedInstances] = useState<string[]>([]);
  const [_billingPeriod, _setBillingPeriod] = useState(() => localMonthDateRange());

  // Fetch active plan instances
  const { data: planInstances, isLoading } = useQuery({
    queryKey: ["plan-instances-bulk"],
    queryFn: fetchActivePlanInstances,
    enabled: open,
  });

  const displayPrice = (instance: OwnerPlanInstance) => {
    const price = planPriceForCycle(instance);
    if (!price) return "Price unavailable";
    const numericPrice = Number(price);
    if (!Number.isFinite(numericPrice)) return "Price unavailable";
    return new Intl.NumberFormat("en", {
      style: "currency",
      currency: PLAN_CATALOG_CURRENCY,
    }).format(numericPrice);
  };

  const generateBulkInvoices = useMutation({
    mutationFn: async () => {
      const results = [];
      
      for (const instanceId of selectedInstances) {
        try {
          const data = await generatePlanInvoice({
            planInstanceId: instanceId,
            billingPeriodStart: _billingPeriod.start,
            billingPeriodEnd: _billingPeriod.end,
          });

          results.push({ instanceId, success: true, invoiceId: data.id });
        } catch (err) {
          const errorMessage = err instanceof Error ? err.message : 'Unknown error';
          results.push({ instanceId, success: false, error: errorMessage });
        }
      }

      return results;
    },
    onSuccess: (results) => {
      const successCount = results.filter(r => r.success).length;
      const failCount = results.filter(r => !r.success).length;
      
      if (failCount === 0) {
        toast.success(`Successfully generated ${successCount} invoices`);
      } else {
        toast.warning(`Generated ${successCount} invoices, ${failCount} failed`);
      }
      
      queryClient.invalidateQueries({ queryKey: ["subscription-invoices"] });
      onOpenChange(false);
      setSelectedInstances([]);
    },
    onError: (error: Error) => {
      toast.error(`Failed to generate invoices: ${error.message}`);
    },
  });

  const toggleInstance = (instanceId: string) => {
    setSelectedInstances(prev =>
      prev.includes(instanceId)
        ? prev.filter(id => id !== instanceId)
        : [...prev, instanceId]
    );
  };

  const toggleAll = () => {
    if (selectedInstances.length === planInstances?.length) {
      setSelectedInstances([]);
    } else {
      setSelectedInstances(planInstances?.map(p => p.id) || []);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent sx={{ maxWidth: '2xl' }}>
        <DialogHeader>
          <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <DescriptionIcon sx={{ height: 20, width: 20 }} />
            Bulk Invoice Generation
          </DialogTitle>
        </DialogHeader>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 1.5, bgcolor: 'grey.100', borderRadius: 2 }}>
            <Box sx={{ fontSize: '0.875rem' }}>
              <Box sx={{ fontWeight: 500 }}>Billing Period</Box>
              <Box sx={{ color: 'text.secondary' }}>
                {/* INV-TIME-001: these become subscription_invoices @db.Date
                    fields; an instant conversion shifts their label west of UTC. */}
                {formatDbDate(_billingPeriod.start, "P")} - {formatDbDate(_billingPeriod.end, "P")}
              </Box>
            </Box>
            <Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
              {selectedInstances.length} selected
            </Box>
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <Label>Select Plan Instances</Label>
              <Button variant="outline" size="sm" onClick={toggleAll}>
                {selectedInstances.length === planInstances?.length ? "Deselect All" : "Select All"}
              </Button>
            </Box>

            {isLoading ? (
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', p: 4 }}>
                <CircularProgress size={24} />
              </Box>
            ) : (
              <ScrollArea sx={{ height: '300px', border: 1, borderColor: 'divider', borderRadius: 1, p: 2 }}>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                  {planInstances?.map((instance) => (
                    <Box
                      key={instance.id}
                      sx={{ display: 'flex', alignItems: 'center', flexDirection: 'row', gap: 1.5, p: 1.5, border: 1, borderColor: 'divider', borderRadius: 2, cursor: 'pointer', '&:hover': { bgcolor: 'action.hover' } }}
                      onClick={() => toggleInstance(instance.id)} role="button" tabIndex={0} onKeyDown={onActivate(() => { toggleInstance(instance.id) })}>
                      <Checkbox
                        checked={selectedInstances.includes(instance.id)}
                        onCheckedChange={() => toggleInstance(instance.id)}
                      />
                      <Box sx={{ flex: 1 }}>
                        <Box sx={{ fontWeight: 500 }}>
                          {instance.tenant?.name || instance.tenant_id}
                        </Box>
                        <Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                          {instance.plan_definition?.name || 'Unassigned plan'} - {instance.billing_cycle || 'Unspecified cadence'}
                        </Box>
                      </Box>
                      <Box sx={{ fontSize: '0.875rem', fontWeight: 500 }}>
                        {displayPrice(instance)}
                      </Box>
                    </Box>
                  ))}
                </Box>
              </ScrollArea>
            )}
          </Box>

          <Box sx={{ display: 'flex', gap: 1 }}>
            <Button
              onClick={() => generateBulkInvoices.mutate()}
              disabled={generateBulkInvoices.isPending || selectedInstances.length === 0}
              sx={{ flex: 1 }}
            >
              {generateBulkInvoices.isPending && <CircularProgress size={16} sx={{ mr: 1 }} />}
              {generateBulkInvoices.isPending 
                ? `Generating ${selectedInstances.length} Invoices...` 
                : `Generate ${selectedInstances.length} Invoices`}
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
