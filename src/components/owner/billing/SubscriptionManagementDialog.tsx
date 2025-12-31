import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import BoltIcon from "@mui/icons-material/Bolt";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import CancelIcon from "@mui/icons-material/Cancel";
import CreditCardIcon from "@mui/icons-material/CreditCard";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { format } from "date-fns";
import { useState } from "react";
import { toast } from "sonner";
import { PlanInstance } from "@/types/common";

interface SubscriptionManagementDialogProps {
  subscription: PlanInstance;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function SubscriptionManagementDialog({
  subscription,
  open,
  onOpenChange,
}: SubscriptionManagementDialogProps) {
  const [action, setAction] = useState<string>("");

  if (!subscription) return null;

  const handleAction = () => {
    switch (action) {
      case "suspend":
        toast.success("Subscription suspended");
        break;
      case "reactivate":
        toast.success("Subscription reactivated");
        break;
      case "cancel":
        toast.success("Subscription cancelled");
        break;
      case "upgrade":
        toast.info("Redirecting to plan upgrade...");
        break;
      default:
        toast.error("Please select an action");
        return;
    }
    onOpenChange(false);
  };

  const statusColors: Record<string, "default" | "secondary" | "destructive"> = {
    trial: "secondary",
    active: "default",
    past_due: "secondary",
    suspended: "destructive",
    cancelled: "secondary",
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <div className="flex items-center justify-between">
            <DialogTitle>Manage Subscription</DialogTitle>
            <Badge variant={statusColors[subscription.status]}>
              {subscription.status}
            </Badge>
          </div>
        </DialogHeader>

        <div className="space-y-6">
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-sm text-muted-foreground">Plan</p>
                <p className="font-medium">
                  {(subscription.template_snapshot as { name?: string } | null)?.name || "Custom Plan"}
                </p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Billing Cycle</p>
                <p className="font-medium capitalize">{subscription.cadence}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Start Date</p>
                <p className="font-medium">
                  {format(new Date(subscription.effective_date), "MMM d, yyyy")}
                </p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Price</p>
                <p className="font-medium">
                  {new Intl.NumberFormat("en-KE", {
                    style: "currency",
                    currency: "KES",
                  }).format(subscription.monthly_price)}{" "}
                  / {subscription.cadence === "monthly" ? "month" : "year"}
                </p>
              </div>
            </div>
          </div>

          <Separator />

          <div className="space-y-4">
            <Label>Manage Subscription</Label>
            <Select value={action} onValueChange={setAction}>
              <SelectTrigger>
                <SelectValue placeholder="Select an action..." />
              </SelectTrigger>
              <SelectContent>
                {subscription.status === "active" && (
                  <>
                    <SelectItem value="suspend">
                      <div className="flex items-center gap-2">
                        <CancelIcon className="h-4 w-4" />
                        Suspend Subscription
                      </div>
                    </SelectItem>
                    <SelectItem value="cancel">
                      <div className="flex items-center gap-2">
                        <CancelIcon className="h-4 w-4" />
                        Cancel Subscription
                      </div>
                    </SelectItem>
                  </>
                )}
                {(subscription.status === "suspended" ||
                  subscription.status === "past_due") && (
                  <SelectItem value="reactivate">
                    <div className="flex items-center gap-2">
                      <BoltIcon className="h-4 w-4" />
                      Reactivate Subscription
                    </div>
                  </SelectItem>
                )}
                <SelectItem value="upgrade">
                  <div className="flex items-center gap-2">
                    <CreditCardIcon className="h-4 w-4" />
                    Upgrade Plan
                  </div>
                </SelectItem>
                <SelectItem value="change-cadence">
                  <div className="flex items-center gap-2">
                    <CalendarTodayIcon className="h-4 w-4" />
                    Change Billing Cycle
                  </div>
                </SelectItem>
              </SelectContent>
            </Select>

            {action === "suspend" && (
              <p className="text-sm text-muted-foreground">
                Suspending will prevent access until reactivated. No charges will be made during suspension.
              </p>
            )}
            {action === "cancel" && (
              <p className="text-sm text-destructive">
                Cancelling will end the subscription at the end of the current billing period. This action cannot be undone.
              </p>
            )}
            {action === "reactivate" && (
              <p className="text-sm text-muted-foreground">
                Reactivating will restore full access and resume billing.
              </p>
            )}
          </div>

          <div className="flex gap-2 justify-end">
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button onClick={handleAction} disabled={!action}>
              Confirm Action
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
