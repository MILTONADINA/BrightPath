import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import CircularProgress from "@mui/material/CircularProgress";
import DescriptionIcon from "@mui/icons-material/Description";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Checkbox } from "@/components/ui/checkbox";
import { ScrollArea } from "@/components/ui/scroll-area";

export function BulkInvoiceGenerationDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const queryClient = useQueryClient();
  const [selectedInstances, setSelectedInstances] = useState<string[]>([]);
  const [_billingPeriod, _setBillingPeriod] = useState({
    start: new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().split('T')[0],
    end: new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0).toISOString().split('T')[0],
  });

  interface PlanInstance {
    id: string;
    organizations?: { name: string } | null;
    tenants?: { name: string } | null;
    template_snapshot?: { name?: string } | null;
    cadence: string;
    monthly_price?: number;
  }
  // Fetch active plan instances
  const { data: planInstances, isLoading } = useQuery({
    queryKey: ["plan-instances-bulk"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("plan_instances")
        .select(`
          *,
          organizations:organization_id (name),
          tenants:tenant_id (name)
        `)
        .eq("status", "active")
        .limit(1000);
      if (error) throw error;
      return data as PlanInstance[];
    },
    enabled: open,
  });

  const generateBulkInvoices = useMutation({
    mutationFn: async () => {
      const results = [];
      
      for (const instanceId of selectedInstances) {
        try {
          const { data, error } = await supabase.functions.invoke("generate-subscription-invoice", {
            body: {
              planInstanceId: instanceId,
              billingPeriodStart: _billingPeriod.start,
              billingPeriodEnd: _billingPeriod.end,
            },
          });

          if (error) {
            results.push({ instanceId, success: false, error: error.message });
          } else {
            results.push({ instanceId, success: true, invoiceId: data.invoiceId });
          }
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
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <DescriptionIcon className="h-5 w-5" />
            Bulk Invoice Generation
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <div className="flex items-center justify-between p-3 bg-muted rounded-lg">
            <div className="text-sm">
              <div className="font-medium">Billing Period</div>
              <div className="text-muted-foreground">
                {new Date(_billingPeriod.start).toLocaleDateString()} - {new Date(_billingPeriod.end).toLocaleDateString()}
              </div>
            </div>
            <div className="text-sm text-muted-foreground">
              {selectedInstances.length} selected
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>Select Plan Instances</Label>
              <Button variant="outline" size="sm" onClick={toggleAll}>
                {selectedInstances.length === planInstances?.length ? "Deselect All" : "Select All"}
              </Button>
            </div>

            {isLoading ? (
              <div className="flex items-center justify-center p-8">
                <CircularProgress className="h-6 w-6 animate-spin" />
              </div>
            ) : (
              <ScrollArea className="h-[300px] border rounded-md p-4">
                <div className="space-y-3">
                  {planInstances?.map((instance) => (
                    <div
                      key={instance.id}
                      className="flex items-center space-x-3 p-3 border rounded-lg hover:bg-muted/50 cursor-pointer"
                      onClick={() => toggleInstance(instance.id)}
                    >
                      <Checkbox
                        checked={selectedInstances.includes(instance.id)}
                        onCheckedChange={() => toggleInstance(instance.id)}
                      />
                      <div className="flex-1">
                        <div className="font-medium">
                          {instance.organizations?.name || instance.tenants?.name || 'Unknown'}
                        </div>
                        <div className="text-sm text-muted-foreground">
                          {instance.template_snapshot?.name || 'Custom Plan'} - {instance.cadence}
                        </div>
                      </div>
                      <div className="text-sm font-medium">
                        KES {(instance.monthly_price || 0).toLocaleString()}
                      </div>
                    </div>
                  ))}
                </div>
              </ScrollArea>
            )}
          </div>

          <div className="flex gap-2">
            <Button
              onClick={() => generateBulkInvoices.mutate()}
              disabled={generateBulkInvoices.isPending || selectedInstances.length === 0}
              className="flex-1"
            >
              {generateBulkInvoices.isPending && <CircularProgress className="mr-2 h-4 w-4 animate-spin" />}
              {generateBulkInvoices.isPending 
                ? `Generating ${selectedInstances.length} Invoices...` 
                : `Generate ${selectedInstances.length} Invoices`}
            </Button>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
