import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Calendar, DollarSign, TrendingUp, AlertTriangle } from "lucide-react";
import { format } from "date-fns";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

type PlanInstance = any;

export function SubscriptionManagementDialog({
  planInstance,
  open,
  onOpenChange,
}: {
  planInstance: PlanInstance | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const queryClient = useQueryClient();

  const updateStatus = useMutation({
    mutationFn: async (newStatus: string) => {
      if (!planInstance) return;
      const { error } = await supabase
        .from("plan_instances")
        .update({ status: newStatus as any })
        .eq("id", planInstance.id);

      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Subscription status updated");
      queryClient.invalidateQueries({ queryKey: ["active-plan-instances"] });
      onOpenChange(false);
    },
    onError: (error: Error) => {
      toast.error(`Failed to update status: ${error.message}`);
    },
  });

  if (!planInstance) return null;

  const snapshot = planInstance.template_snapshot as any;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Manage Subscription</DialogTitle>
        </DialogHeader>

        <div className="space-y-6">
          {/* Subscription Info */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-sm text-muted-foreground">Plan</div>
                <div className="text-lg font-semibold">{snapshot?.name}</div>
              </div>
              <Badge>{planInstance.status}</Badge>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <div className="text-sm text-muted-foreground">Billing Cycle</div>
                <div className="font-medium capitalize flex items-center gap-2">
                  <Calendar className="h-4 w-4" />
                  {planInstance.cadence}
                </div>
              </div>
              <div>
                <div className="text-sm text-muted-foreground">Price</div>
                <div className="font-medium flex items-center gap-2">
                  <DollarSign className="h-4 w-4" />
                  KES {planInstance.monthly_price.toLocaleString()}/mo
                </div>
              </div>
              <div>
                <div className="text-sm text-muted-foreground">Start Date</div>
                <div className="font-medium">
                  {format(new Date(planInstance.effective_date), "MMM dd, yyyy")}
                </div>
              </div>
              {planInstance.end_date && (
                <div>
                  <div className="text-sm text-muted-foreground">End Date</div>
                  <div className="font-medium">
                    {format(new Date(planInstance.end_date), "MMM dd, yyyy")}
                  </div>
                </div>
              )}
            </div>
          </div>

          <Separator />

          {/* Features */}
          <div>
            <div className="text-sm font-medium mb-3">Plan Features</div>
            <div className="grid grid-cols-2 gap-2">
              {snapshot?.features &&
                Object.entries(snapshot.features).map(([key, enabled]: [string, any]) => (
                  <div key={key} className="text-sm flex items-center gap-2">
                    {enabled ? (
                      <TrendingUp className="h-3 w-3 text-green-600" />
                    ) : (
                      <AlertTriangle className="h-3 w-3 text-muted-foreground" />
                    )}
                    <span className={enabled ? "" : "text-muted-foreground"}>
                      {key.replace(/_/g, " ")}
                    </span>
                  </div>
                ))}
            </div>
          </div>

          <Separator />

          {/* Actions */}
          <div className="space-y-3">
            <div className="text-sm font-medium">Subscription Actions</div>
            <div className="flex gap-2">
              {planInstance.status === "active" && (
                <>
                  <Button
                    variant="outline"
                    onClick={() => updateStatus.mutate("suspended")}
                    disabled={updateStatus.isPending}
                  >
                    Suspend
                  </Button>
                  <Button
                    variant="destructive"
                    onClick={() => updateStatus.mutate("cancelled")}
                    disabled={updateStatus.isPending}
                  >
                    Cancel
                  </Button>
                </>
              )}
              {planInstance.status === "suspended" && (
                <Button
                  onClick={() => updateStatus.mutate("active")}
                  disabled={updateStatus.isPending}
                >
                  Reactivate
                </Button>
              )}
              {planInstance.status === "trial" && (
                <Button
                  onClick={() => updateStatus.mutate("active")}
                  disabled={updateStatus.isPending}
                >
                  Convert to Active
                </Button>
              )}
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
