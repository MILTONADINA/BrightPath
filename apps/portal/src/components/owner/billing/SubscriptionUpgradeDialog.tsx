import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { onActivate } from "@/lib/a11y/activate";
import BoltIcon from "@mui/icons-material/Bolt";
import CheckIcon from "@mui/icons-material/Check";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useState } from "react";
import { toast } from "sonner";
import { PlanInstance } from "@/types/common";
import { Box } from "@mui/material";
import { formatFeeAggregate, resolveNamedFeeCurrency } from "@/lib/fee-currency";
import { subtractExactMoney } from "@/lib/exact-money";

type CurrencyPlanInstance = PlanInstance & { currency?: string | null };

interface SubscriptionUpgradeDialogProps {
  currentPlan: CurrencyPlanInstance;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function SubscriptionUpgradeDialog({
  currentPlan,
  open,
  onOpenChange,
}: SubscriptionUpgradeDialogProps) {
  const [selectedPlan, setSelectedPlan] = useState<string>("");

  const planCurrency = resolveNamedFeeCurrency(currentPlan.currency);
  const formatPlanMoney = (amount: unknown) =>
    formatFeeAggregate(amount, planCurrency);

  const upgradePlans = [
    {
      id: "professional",
      name: "Professional",
      price: "15000.00",
      features: [
        "500 Active Users",
        "50 GB Storage",
        "Advanced Analytics",
        "Priority Support",
        "Custom Integrations",
      ],
      recommended: true,
    },
    {
      id: "enterprise",
      name: "Enterprise",
      price: "30000.00",
      features: [
        "Unlimited Users",
        "200 GB Storage",
        "Advanced Security",
        "24/7 Dedicated Support",
        "Custom Development",
        "SLA Guarantee",
      ],
      recommended: false,
    },
  ];

  const handleUpgrade = () => {
    if (!selectedPlan) {
      toast.error("Please select a plan");
      return;
    }

    toast.success("Upgrade request submitted");
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent sx={{ maxWidth: '4xl' }}>
        <DialogHeader>
          <DialogTitle>Upgrade Your Subscription</DialogTitle>
        </DialogHeader>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          {/* Current Plan Info */}
          <Box sx={{ bgcolor: 'grey.100', p: 2, borderRadius: 2 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Current Plan</Box>
                <Box component="p" sx={{ fontSize: '1.125rem', fontWeight: 600 }}>
                  {(currentPlan?.template_snapshot as { name?: string })?.name || "Basic Plan"}
                </Box>
              </div>
              <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
                {formatPlanMoney(currentPlan?.monthly_price ?? "0.00")}
                <Box component="span" sx={{ fontSize: '0.875rem', fontWeight: 400, color: 'text.secondary' }}>
                  /month
                </Box>
              </Box>
            </Box>
          </Box>

          {/* Upgrade Options */}
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 2 }}>
            {upgradePlans.map((plan) => (
              <Card
                key={plan.id}
                onClick={() => setSelectedPlan(plan.id)}
                sx={{ cursor: 'pointer', outline: selectedPlan === plan.id ? '2px solid' : 'none', outlineColor: 'primary.main', borderColor: selectedPlan === plan.id ? 'primary.main' : undefined, '&:hover': { borderColor: 'primary.light' } }} role="button" tabIndex={0} onKeyDown={onActivate(() => { setSelectedPlan(plan.id) })}>
                <CardContent sx={{ p: 3 }}>
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                    {/* Header */}
                    <div>
                      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
                        <Box component="h3" sx={{ fontSize: '1.25rem', fontWeight: 700 }}>{plan.name}</Box>
                        {plan.recommended && (
                          <Badge variant="default">
                            <TrendingUpIcon sx={{ mr: 0.5, height: 12, width: 12 }} />
                            Recommended
                          </Badge>
                        )}
                      </Box>
                      <Box sx={{ fontSize: '1.875rem', fontWeight: 700 }}>
                        {formatPlanMoney(plan.price)}
                        <Box component="span" sx={{ fontSize: '1rem', fontWeight: 400, color: 'text.secondary' }}>
                          /month
                        </Box>
                      </Box>
                    </div>

                    {/* Features */}
                    <Box component="ul" sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                      {plan.features.map((feature, i) => (
                        <Box component="li" key={i} sx={{ display: 'flex', alignItems: 'center', gap: 1, fontSize: '0.875rem' }}>
                          <CheckIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
                          <span>{feature}</span>
                        </Box>
                      ))}
                    </Box>

                    {/* Savings */}
                    {currentPlan && (
                      <Box sx={{ bgcolor: 'success.light', color: 'success.main', p: 1.5, borderRadius: 2, fontSize: '0.875rem' }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                          <BoltIcon sx={{ height: 16, width: 16 }} />
                          <Box component="span" sx={{ fontWeight: 500 }}>
                            Additional cost:{" "}
                            {formatPlanMoney(
                              subtractExactMoney(plan.price, currentPlan.monthly_price),
                            )}
                            /month
                          </Box>
                        </Box>
                      </Box>
                    )}
                  </Box>
                </CardContent>
              </Card>
            ))}
          </Box>

          {/* Upgrade Info */}
          <Box sx={{ bgcolor: 'primary.light', color: 'primary.main', p: 2, borderRadius: 2, fontSize: '0.875rem' }}>
            <Box component="h4" sx={{ fontWeight: 600, mb: 1 }}>What happens when you upgrade?</Box>
            <Box component="ul" sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
              <li>• Your new plan takes effect immediately</li>
              <li>• You'll be charged a prorated amount for the current billing cycle</li>
              <li>• All new features will be available right away</li>
              <li>• You can downgrade at any time (takes effect next billing cycle)</li>
            </Box>
          </Box>

          {/* Actions */}
          <Box sx={{ display: 'flex', gap: 1, justifyContent: 'flex-end' }}>
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button onClick={handleUpgrade} disabled={!selectedPlan}>
              <BoltIcon sx={{ mr: 1, height: 16, width: 16 }} />
              Upgrade Now
            </Button>
          </Box>
        </Box>
      </DialogContent>
    </Dialog>
  );
}
