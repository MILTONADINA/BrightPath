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
import { formatInTenantTime } from "@/lib/timezone-utils";
import { useTenantConfig } from "@/hooks/useTenantConfig";
import { useState } from "react";
import { toast } from "sonner";
import { PlanInstance } from "@/types/common";
import { Box } from "@mui/material";
import { formatFeeAggregate, resolveNamedFeeCurrency } from "@/lib/fee-currency";

type CurrencyPlanInstance = PlanInstance & { currency?: string | null };

interface SubscriptionManagementDialogProps {
  subscription: CurrencyPlanInstance;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function SubscriptionManagementDialog({
  subscription,
  open,
  onOpenChange,
}: SubscriptionManagementDialogProps) {
  const [action, setAction] = useState<string>("");
  const { locale } = useTenantConfig();

  if (!subscription) return null;

  const formattedMonthlyPrice = formatFeeAggregate(
    subscription.monthly_price,
    resolveNamedFeeCurrency(subscription.currency),
  );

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
      <DialogContent sx={{ maxWidth: 'lg' }}>
        <DialogHeader>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <DialogTitle>Manage Subscription</DialogTitle>
            <Badge variant={statusColors[subscription.status]}>
              {subscription.status}
            </Badge>
          </Box>
        </DialogHeader>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 2 }}>
              <div>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Plan</Box>
                <Box component="p" sx={{ fontWeight: 500 }}>
                  {(subscription.template_snapshot as { name?: string } | null)?.name || "Custom Plan"}
                </Box>
              </div>
              <div>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Billing Cycle</Box>
                <Box component="p" sx={{ fontWeight: 500, textTransform: 'capitalize' }}>{subscription.cadence}</Box>
              </div>
              <div>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Start Date</Box>
                <Box component="p" sx={{ fontWeight: 500 }}>
                  {/* INV-TIME-002: this stale alias represents plan_instances.started_at
                      TIMESTAMPTZ, not DATE. Preserve and tenant-zone the instant. */}
                  {subscription.effective_date
                    ? formatInTenantTime(subscription.effective_date, "MMM d, yyyy", locale.timezone)
                    : "—"}
                </Box>
              </div>
              <div>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Price</Box>
                <Box component="p" sx={{ fontWeight: 500 }}>
                  {formattedMonthlyPrice}{" "}
                  / {subscription.cadence === "monthly" ? "month" : "year"}
                </Box>
              </div>
            </Box>
          </Box>

          <Separator />

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Label>Manage Subscription</Label>
            <Select value={action} onValueChange={setAction}>
              <SelectTrigger>
                <SelectValue placeholder="Select an action..." />
              </SelectTrigger>
              <SelectContent>
                {subscription.status === "active" && (
                  <>
                    <SelectItem value="suspend">
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <CancelIcon sx={{ height: 16, width: 16 }} />
                        Suspend Subscription
                      </Box>
                    </SelectItem>
                    <SelectItem value="cancel">
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <CancelIcon sx={{ height: 16, width: 16 }} />
                        Cancel Subscription
                      </Box>
                    </SelectItem>
                  </>
                )}
                {(subscription.status === "suspended" ||
                  subscription.status === "past_due") && (
                  <SelectItem value="reactivate">
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <BoltIcon sx={{ height: 16, width: 16 }} />
                      Reactivate Subscription
                    </Box>
                  </SelectItem>
                )}
                <SelectItem value="upgrade">
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <CreditCardIcon sx={{ height: 16, width: 16 }} />
                    Upgrade Plan
                  </Box>
                </SelectItem>
                <SelectItem value="change-cadence">
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <CalendarTodayIcon sx={{ height: 16, width: 16 }} />
                    Change Billing Cycle
                  </Box>
                </SelectItem>
              </SelectContent>
            </Select>

            {action === "suspend" && (
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                Suspending will prevent access until reactivated. No charges will be made during suspension.
              </Box>
            )}
            {action === "cancel" && (
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>
                Cancelling will end the subscription at the end of the current billing period. This action cannot be undone.
              </Box>
            )}
            {action === "reactivate" && (
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                Reactivating will restore full access and resume billing.
              </Box>
            )}
          </Box>

          <Box sx={{ display: 'flex', gap: 1, justifyContent: 'flex-end' }}>
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button onClick={handleAction} disabled={!action}>
              Confirm Action
            </Button>
          </Box>
        </Box>
      </DialogContent>
    </Dialog>
  );
}
